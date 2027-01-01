// URL helpers shared by the worker, the web app, and the extension.

const HTTP_RE = /^https?:\/\//i
const ANY_SCHEME_RE = /^[a-z][a-z0-9+.-]*:\/\//i

/** `url` in the ASCII form browsers send (%-encoded path, punycode host), or null if it doesn't parse. */
export function asciiUrl(url: string): string | null {
  try {
    return new URL(url).href
  } catch {
    return null
  }
}

/** "Https://x" → "https://x" (phone keyboards capitalise the first letter). */
export const lowerScheme = (url: string) => url.replace(HTTP_RE, (scheme) => scheme.toLowerCase())

/** What someone typed → an http(s) URL ("example.com" means https), or null if no browser could open it. */
export function normalizeUrl(input: string): string | null {
  if (ANY_SCHEME_RE.test(input) && !HTTP_RE.test(input)) return null // ftp://, chrome://, …
  const url = HTTP_RE.test(input) ? lowerScheme(input) : `https://${input}`
  return asciiUrl(url) === null ? null : url
}
