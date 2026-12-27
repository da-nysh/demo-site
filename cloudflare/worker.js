const MEDIA_PREFIX = '/media/'
const MAX_KEY_LENGTH = 1024
const ALLOWED_CONTENT_TYPES = new Set([
  'image/avif',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
])

function getObjectKey(pathname) {
  if (!pathname.startsWith(MEDIA_PREFIX)) return null

  let key
  try {
    key = decodeURIComponent(pathname.slice(MEDIA_PREFIX.length))
  } catch {
    return null
  }

  if (
    !key ||
    key.length > MAX_KEY_LENGTH ||
    key.includes('\\') ||
    [...key].some((character) => {
      const codePoint = character.codePointAt(0)
      return codePoint < 32 || codePoint === 127
    }) ||
    key.split('/').some((part) => !part || part === '.' || part === '..')
  ) {
    return null
  }

  return key
}

function objectHeaders(object) {
  const contentType = object.httpMetadata?.contentType?.toLowerCase()
  if (!contentType || !ALLOWED_CONTENT_TYPES.has(contentType)) return null

  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'Content-Disposition': 'inline',
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
  })

  if (object.httpEtag) headers.set('ETag', object.httpEtag)
  if (object.size !== undefined) headers.set('Content-Length', String(object.size))

  return headers
}

export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', {
        status: 405,
        headers: { Allow: 'GET, HEAD' },
      })
    }

    const key = getObjectKey(new URL(request.url).pathname)
    if (!key) return new Response('Not found', { status: 404 })

    const object =
      request.method === 'HEAD'
        ? await env.MEDIA_BUCKET.head(key)
        : await env.MEDIA_BUCKET.get(key)

    if (!object) return new Response('Not found', { status: 404 })

    const headers = objectHeaders(object)
    if (!headers) return new Response('Unsupported media type', { status: 415 })

    return new Response(request.method === 'HEAD' ? null : object.body, {
      headers,
    })
  },
}
