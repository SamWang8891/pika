import { env } from 'cloudflare:workers'
import app from '../src/server/index'
import type { ExpiresIn } from '../src/shared/types'

interface Created {
  message: string
  data: { shortened_key: string | null } | null
}

export const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  app.request(`/api/v4/${path}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers }, env)

export const create = (body: unknown) => post('create_record', body)

/** Shortens `url` the way the Shorten button does (or with `extra` options) and returns the short key. */
export async function shorten(url: string, expires_in: ExpiresIn, extra: { custom_keyword?: string; random_string?: true } = {}) {
  const res = await create({ url, expires_in, ...extra })
  const { message, data } = await res.json<Created>()
  if (res.status !== 200 || !data?.shortened_key) throw new Error(`create_record answered ${res.status}: ${message}`)
  return data.shortened_key
}

/** Where a short link leads, or null if it isn't one (the web app answers instead). */
export const destination = async (key: string) => (await app.request(`/${key}`, {}, env)).headers.get('Location')

export const remove = (body: { url: string } | { short: string }) =>
  app.request('/api/v4/delete_record', { method: 'DELETE', body: JSON.stringify(body), headers: { Authorization: `Bearer ${env.BEARER_TOKEN}` } }, env)

/** Every link to `url`, as { key: minutes left }, with null for "never". */
export async function links(url: string) {
  const { results } = await env.DB.prepare("SELECT short, round((julianday(expires_at) - julianday('now')) * 1440) AS minutes FROM urls WHERE orig = ?1")
    .bind(url)
    .all<{ short: string; minutes: number | null }>()
  return Object.fromEntries(results.map((row) => [row.short, row.minutes]))
}

/** Lets time pass for every link. */
export const wait = (minutes: number) =>
  env.DB.prepare('UPDATE urls SET expires_at = datetime(expires_at, ?1) WHERE expires_at IS NOT NULL').bind(`-${minutes} minutes`).run()

/** An empty server: no links, and every dictionary word free. */
export const reset = () => env.DB.batch([env.DB.prepare('DELETE FROM urls'), env.DB.prepare('UPDATE dict SET used = 0')])
