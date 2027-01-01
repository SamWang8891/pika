import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import app from '../src/server/index'
import { post } from './helpers'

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

  get cookieNames() {
    return [...this.cookies.keys()]
  }
}

let browser: Browser

beforeEach(async () => {
  await post('change_pass', { new_pass: password }, { Authorization: `Bearer ${env.BEARER_TOKEN}` })
  browser = new Browser()
})

describe('logging in and out', () => {
  it('lasts until logging out', async () => {
    expect(await browser.isLoggedIn()).toBe(false)
    expect(await browser.login()).toBe(200)
    expect(await browser.isLoggedIn()).toBe(true)
    expect(await browser.request('GET', 'get_all_records')).toBe(200)
    await browser.logout()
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

  it('can log in again straight away', async () => {
    await browser.login()
    await browser.logout()
    await browser.login()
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

  it('sets cookies only for someone who has logged in', async () => {
    await browser.isLoggedIn()
    await browser.login('wrong')
    await browser.logout()
    expect(browser.cookieNames).toEqual([])

    await browser.login()
    expect(browser.cookieNames).toEqual(['session'])
    await browser.logout()
    expect(browser.cookieNames).toEqual(['logged_out'])
  })

  it('ignores forged cookies', async () => {
    browser.set('session', `${Date.now() + 60_000}.${Date.now()}.x`)
    expect(await browser.isLoggedIn()).toBe(false)
    browser.set('logged_out', String(Date.now() + 60_000)) // must not lock anyone out
    await browser.login()
    expect(await browser.isLoggedIn()).toBe(true)
  })
})
