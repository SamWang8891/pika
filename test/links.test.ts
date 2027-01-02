import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { create, destination, links, remove, reset, shorten, wait } from './helpers'

const HOUR = 60
const DAY = 24 * HOUR
const WEEK = 7 * DAY
const url = 'https://example.com/page'
const own = 'MyLink1' // a custom keyword that isn't a dictionary word

beforeEach(reset)

describe('shortening a URL that already has a link', () => {
  it('keeps the word and extends it to a later expiry', async () => {
    const word = await shorten(url, '1h')
    expect(await links(url)).toEqual({ [word]: HOUR })

    expect(await shorten(url, '7d')).toBe(word)
    expect(await links(url)).toEqual({ [word]: WEEK })
  })

  it('extends the word to never', async () => {
    const word = await shorten(url, '1h')
    expect(await shorten(url, 'never')).toBe(word)
    expect(await links(url)).toEqual({ [word]: null })
  })

  it('never shortens what the word already has', async () => {
    const word = await shorten(url, '7d')
    expect(await shorten(url, '1h')).toBe(word)
    expect(await links(url)).toEqual({ [word]: WEEK })

    await shorten(url, 'never')
    expect(await shorten(url, '7d')).toBe(word)
    expect(await links(url)).toEqual({ [word]: null })
  })

  // Random strings follow the same rule, but one could happen to be a dictionary word.
  it('gives the URL a word when its custom links end too soon, and leaves those alone', async () => {
    await shorten(url, '1h', { custom_keyword: own })
    await shorten(url, '12h', { custom_keyword: 'MyLink2' })
    const word = await shorten(url, '7d')
    expect([own, 'MyLink2']).not.toContain(word)
    expect(await links(url)).toEqual({ [own]: HOUR, MyLink2: 12 * HOUR, [word]: WEEK })

    expect(await shorten(url, 'never')).toBe(word)
    expect(await links(url)).toEqual({ [own]: HOUR, MyLink2: 12 * HOUR, [word]: null })
  })

  it('prefers the word to a custom link that lasts longer', async () => {
    const word = await shorten(url, '1h')
    await shorten(url, 'never', { custom_keyword: own })
    expect(await shorten(url, '1d')).toBe(word)
    expect(await links(url)).toEqual({ [own]: null, [word]: DAY })
  })

  it('reuses a custom link that never expires', async () => {
    await shorten(url, 'never', { custom_keyword: own })
    expect(await shorten(url, 'never')).toBe(own)
    expect(await shorten(url, '7d')).toBe(own)
    expect(await links(url)).toEqual({ [own]: null })
  })

  it('reuses a custom link only while it covers 90% of the time asked for', async () => {
    await shorten(url, '1d', { custom_keyword: own })
    await wait(0.09 * DAY)
    expect(await shorten(url, '1d')).toBe(own)

    await wait(0.02 * DAY)
    const word = await shorten(url, '1d')
    expect(word).not.toBe(own)
    expect(await links(url)).toEqual({ [own]: Math.round(0.89 * DAY), [word]: DAY })
  })

  it('treats a custom keyword that is a dictionary word as shared', async () => {
    const { word } = (await env.DB.prepare('SELECT word FROM dict LIMIT 1').first<{ word: string }>())!
    await shorten(url, '1h', { custom_keyword: word })
    expect(await shorten(url, '7d')).toBe(word)
    expect(await links(url)).toEqual({ [word]: WEEK })
  })

  it('starts afresh once the link has expired', async () => {
    await shorten(url, '1h')
    await wait(HOUR + 1)
    const word = await shorten(url, '1d')
    expect(await links(url)).toEqual({ [word]: DAY })
    expect(await env.DB.prepare('SELECT word FROM dict WHERE used = 1').all().then(({ results }) => results)).toEqual([{ word }])
  })

  it('keeps the expiry of a custom keyword that is asked for again', async () => {
    await shorten(url, '1h', { custom_keyword: own })
    expect(await shorten(url, '7d', { custom_keyword: own })).toBe(own)
    expect(await links(url)).toEqual({ [own]: HOUR })
    expect((await create({ url: 'https://example.com/other', custom_keyword: own })).status).toBe(409)
  })

  it('makes a new random string every time', async () => {
    expect(await shorten(url, '1h', { random_string: true })).not.toBe(await shorten(url, '1h', { random_string: true }))
  })
})

describe('the address a link opens', () => {
  it.each([
    ['https://example.com/a?b=1#c', 'https://example.com/a?b=1#c'],
    ['http://example.com/x', 'http://example.com/x'],
    ['example.com:8080/x', 'https://example.com:8080/x'],
    ['Https://example.com/x', 'https://example.com/x'],
    ['https://example.com/a%20b/中?q=%E6%B8%AC試', 'https://example.com/a%20b/%E4%B8%AD?q=%E6%B8%AC%E8%A9%A6'],
    ['https://example.com/a%2Fb%25c', 'https://example.com/a%2Fb%25c'],
    ['https://example.com/?to=ftp://x/y', 'https://example.com/?to=ftp://x/y'],
  ])('%s', async (input, opens) => {
    expect(await destination(await shorten(input, '1h'))).toBe(opens)
  })

  it.each(['', 'https://', 'https://a b', 'https://exa%mple.com/', 'ftp://host/x', 'chrome://settings', 'javascript:alert(1)'])(
    'refuses %j',
    async (input) => {
      expect((await create({ url: input })).status).toBe(400)
    },
  )

  it.each(['null', '5', '[]', '"text"', '{broken', ''])('refuses the body %j', async (body) => {
    expect((await create(body)).status).toBe(400)
  })

  it('can be deleted by the URL as it was typed', async () => {
    await shorten(url, '1h')
    expect((await remove({ url: 'Https://example.com/page' })).status).toBe(200)
    expect(await links(url)).toEqual({})
  })
})

describe('words that are pages of the app', () => {
  it.each(['login', 'Login', 'ADMIN', 'Logout', 'aPi', 'Index'])('%s is refused as a keyword', async (keyword) => {
    expect((await create({ url, custom_keyword: keyword })).status).toBe(400)
  })

  it('an older link with such a name opens the app, and is not handed out again', async () => {
    await env.DB.prepare("INSERT INTO urls (orig, short, created_at) VALUES (?1, 'Login', datetime('now'))").bind(url).run()
    expect(await destination('Login')).toBeNull()

    const word = await shorten(url, '1h')
    expect(word).not.toBe('Login')
    expect(await destination(word)).toBe(url)
  })

  it('a customised dictionary never yields one', async () => {
    await env.DB.batch([env.DB.prepare('UPDATE dict SET used = 1'), env.DB.prepare("INSERT INTO dict (word, used) VALUES ('Logout', 0)")])
    const res = await create({ url })
    await env.DB.prepare("DELETE FROM dict WHERE word = 'Logout'").run()
    expect(res.status).toBe(503)
  })
})
