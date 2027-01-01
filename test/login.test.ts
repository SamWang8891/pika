import { describe, expect, it } from 'vitest'
import { post } from './helpers'

const attempt = async (ip: string) => (await post('login', { username: 'admin', password: 'wrong' }, { 'CF-Connecting-IP': ip })).status

describe('the limit of 5 login attempts a minute', () => {
  it('counts each IPv4 address separately', async () => {
    for (let i = 0; i < 5; i++) expect(await attempt('198.51.100.1')).toBe(401)
    expect(await attempt('198.51.100.1')).toBe(429)
    expect(await attempt('198.51.100.2')).toBe(401)
  })

  it('counts an IPv6 /64 as one client, however the address is written', async () => {
    for (let i = 1; i <= 5; i++) expect(await attempt(`2001:db8:0:1::${i}`)).toBe(401)
    expect(await attempt('2001:db8:0:1::6')).toBe(429)
    expect(await attempt('2001:0db8:0000:0001:0:0:0:7')).toBe(429)
    expect(await attempt('2001:db8:0:2::1')).toBe(401)
  })

  it('answers a body of null like any other wrong login', async () => {
    expect((await post('login', 'null', { 'CF-Connecting-IP': '198.51.100.3' })).status).toBe(401)
  })
})
