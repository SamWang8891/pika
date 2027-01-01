import { env } from 'cloudflare:workers'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import app from '../src/server/index'
import { create, post } from './helpers'

const password = 'correct horse'

/** A browser: it keeps the cookies of every answer, in the order the answers arrive. */
class Browser {
  private cookies = new Map<string, string>()

  /** A request with the cookies held now. Call the result to let the server handle it, and `receive` its answer. */
  prepare(method: string, path: string, body?: unknown) {
    const headers = { Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; '), 'CF-Connecting-IP': crypto.randomUUID() }
    return async () => app.request(`/api/v4/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }, env)
  }

  receive(answer: Response) {
    for (const cookie of answer.headers.getSetCookie()) {
      const [, name, value, attributes] = cookie.match(/^([^=]+)=([^;]*)(.*)$/)!
      if (/max-age=0/i.test(attributes)) this.cookies.delete(name)
      else this.cookies.set(name, value)
    }
    return answer.status
  }

  async request(method: string, path: string, body?: unknown) {
    return this.receive(await this.prepare(method, path, body)())
  }

  login = (pass = password) => this.request('POST', 'login', { username: 'admin', password: pass })
  logout = () => this.request('POST', 'logout')
  isLoggedIn = async () => (await this.request('GET', 'admin_check')) === 200

  set(name: string, value: string) {
    this.cookies.set(name, value)
  }

  /** What happens to a cookie when its Max-Age runs out. */
  drop(name: string) {
    this.cookies.delete(name)
  }

  has(name: string) {
    return this.cookies.has(name)
  }
}

let browser: Browser

beforeEach(async () => {
  await post('change_pass', { new_pass: password }, { Authorization: `Bearer ${env.BEARER_TOKEN}` })
  browser = new Browser()
})

afterEach(() => {
  vi.useRealTimers()
})

/** Every order of the items. */
const orders = <T>(items: T[]): T[][] =>
  items.length < 2 ? [items] : items.flatMap((item, i) => orders(items.toSpliced(i, 1)).map((rest) => [item, ...rest]))

/** Moves the clock, from wherever it is now. */
const moveClock = (ms: number) => vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + ms })

describe('logging in and out', () => {
  it('lasts until logging out', async () => {
    expect(await browser.isLoggedIn()).toBe(false)
    expect(await browser.login()).toBe(200)
    expect(await browser.isLoggedIn()).toBe(true)
    expect(await browser.request('GET', 'get_all_records')).toBe(200)
    await browser.logout()
    expect(browser.has('session')).toBe(false)
    expect(await browser.isLoggedIn()).toBe(false)
  })

  it('lasts for 30 minutes after the last activity', async () => {
    await browser.login()
    moveClock(20 * 60_000)
    expect(await browser.isLoggedIn()).toBe(true)
    moveClock(20 * 60_000)
    expect(await browser.isLoggedIn()).toBe(true)
    moveClock(31 * 60_000)
    expect(await browser.isLoggedIn()).toBe(false)
  })

  it('stays logged out when earlier requests answer late', async () => {
    await browser.login()
    const handledBefore = await browser.prepare('GET', 'get_all_records')()
    const handleAfter = browser.prepare('GET', 'get_all_records')
    await browser.logout()

    expect(browser.receive(handledBefore)).toBe(200)
    expect(await browser.isLoggedIn()).toBe(false)

    await scheduler.wait(5) // handled at a later time than the logout
    expect(browser.receive(await handleAfter())).toBe(200) // it was sent while logged in
    expect(await browser.isLoggedIn()).toBe(false)
  })

  it('stays logged out whatever order requests sent together are handled and answered in', async () => {
    for (const handled of orders(['records', 'login', 'logout'])) {
      for (const answered of orders(handled)) {
        browser = new Browser()
        await browser.logout()
        await browser.login()
        const requests = new Map([
          ['records', browser.prepare('GET', 'get_all_records')],
          ['login', browser.prepare('POST', 'login', { username: 'admin', password })],
          ['logout', browser.prepare('POST', 'logout')],
        ])
        const answers = new Map<string, Response>()
        for (const name of handled) answers.set(name, await requests.get(name)!())
        for (const name of answered) expect(browser.receive(answers.get(name)!)).toBe(200)
        expect(await browser.isLoggedIn(), `handled ${handled}, answered ${answered}`).toBe(false)
      }
    }
  })

  it('stays logged out even if the session cookie had just run out', async () => {
    await browser.login()
    const late = browser.prepare('GET', 'get_all_records')
    browser.drop('session')
    await browser.logout()
    expect(browser.receive(await late())).toBe(200)
    expect(await browser.isLoggedIn()).toBe(false)
  })

  it('can log in again straight away', async () => {
    await browser.login()
    await browser.logout()
    await browser.login()
    expect(await browser.isLoggedIn()).toBe(true)
    expect(await browser.isLoggedIn()).toBe(true) // with the session the first check renewed

    browser.drop('last_logout') // it runs out after an hour, which must not end the session
    expect(await browser.isLoggedIn()).toBe(true)
  })

  it('ends the session for good after a wrong password', async () => {
    await browser.login()
    const late = await browser.prepare('GET', 'get_all_records')()
    expect(await browser.login('wrong')).toBe(401)
    browser.receive(late)
    expect(await browser.isLoggedIn()).toBe(false)
  })

  it('leaves other browsers logged in', async () => {
    const other = new Browser()
    await other.login()
    await browser.login()
    await browser.logout()
    expect(await other.isLoggedIn()).toBe(true)
  })

  it('ends every session when the password changes', async () => {
    await browser.login()
    await post('change_pass', { new_pass: 'another password' }, { Authorization: `Bearer ${env.BEARER_TOKEN}` })
    expect(await browser.isLoggedIn()).toBe(false)
  })

  it('sets no cookies for visitors who only use short links', async () => {
    const created = await create({ url: 'https://example.com', custom_keyword: 'visit1' })
    const opened = await app.request('/visit1', {}, env)
    expect([created.status, opened.status]).toEqual([200, 307])
    expect([...created.headers.getSetCookie(), ...opened.headers.getSetCookie()]).toEqual([])
  })

  it('ignores forged cookies', async () => {
    browser.set('session', `${Date.now() + 60_000}.${Date.now()}.x`)
    expect(await browser.isLoggedIn()).toBe(false)
    await browser.login()
    browser.set('last_logout', `${crypto.randomUUID()}.x`)
    expect(await browser.isLoggedIn()).toBe(true)
  })
})
