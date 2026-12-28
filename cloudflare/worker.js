const MEDIA_PREFIX = '/media/'
const UPLOAD_PREFIX = '/api/uploads/'
const ALBUM_PREFIX = '/api/albums/'
const CATALOG_PREFIX = '/api/catalog/'
const MAX_KEY_LENGTH = 1024
const MAX_UPLOAD_SIZE = 25 * 1024 * 1024
const ALLOWED_CONTENT_TYPES = new Set([
  'image/avif',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
])
const FILE_EXTENSIONS = {
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

function validKey(pathname, prefix) {
  if (!pathname.startsWith(prefix)) return null
  let key
  try {
    key = decodeURIComponent(pathname.slice(prefix.length))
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

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin')
  const allowedOrigins = (env.ALLOWED_ORIGINS || '').split(',').map((item) => item.trim())
  const headers = new Headers({
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Credentials': 'true',
  })
  if (origin && allowedOrigins.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin)
  }
  return headers
}

function response(request, env, body, status = 200, headers = {}) {
  const resultHeaders = corsHeaders(request, env)
  new Headers(headers).forEach((value, key) => resultHeaders.set(key, value))
  return new Response(body, { status, headers: resultHeaders })
}

function base64UrlToBytes(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

function decodeJwtPart(value) {
  return JSON.parse(new TextDecoder().decode(base64UrlToBytes(value)))
}

async function accessKeys(env) {
  const url = `https://${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`
  const cache = globalThis.caches?.default
  const cacheKey = new Request(url)
  let cached = await cache?.match(cacheKey)
  if (!cached) {
    const fetched = await fetch(url)
    if (!fetched.ok) throw new Error(`Cloudflare Access returned HTTP ${fetched.status}`)
    cached = fetched.clone()
    if (cache) await cache.put(cacheKey, cached.clone())
  }
  const document = await cached.json()
  return document.keys
}

async function isAuthorized(request, env) {
  const token = request.headers.get('Cf-Access-Jwt-Assertion')
  if (!token || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return false

  try {
    const [encodedHeader, encodedClaims, encodedSignature] = token.split('.')
    if (!encodedHeader || !encodedClaims || !encodedSignature) return false
    const header = decodeJwtPart(encodedHeader)
    const claims = decodeJwtPart(encodedClaims)
    if (
      header.alg !== 'RS256' ||
      claims.iss !== `https://${env.ACCESS_TEAM_DOMAIN}` ||
      !(Array.isArray(claims.aud) ? claims.aud : [claims.aud]).includes(env.ACCESS_AUD) ||
      !Number.isFinite(claims.exp) ||
      claims.exp <= Date.now() / 1000 ||
      (claims.nbf && claims.nbf > Date.now() / 1000)
    ) {
      return false
    }

    const jwk = (await accessKeys(env)).find((key) => key.kid === header.kid)
    if (!jwk) return false
    const publicKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    )
    return crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      publicKey,
      base64UrlToBytes(encodedSignature),
      new TextEncoder().encode(`${encodedHeader}.${encodedClaims}`),
    )
  } catch (error) {
    console.error('Cloudflare Access token verification failed.', error)
    return false
  }
}

function errorResponse(request, env, message, status) {
  return response(request, env, JSON.stringify({ error: message }), status, {
    'Content-Type': 'application/json; charset=utf-8',
  })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') {
      return response(request, env, null, 204, { 'Access-Control-Max-Age': '86400' })
    }

    const mediaKey = validKey(url.pathname, MEDIA_PREFIX)
    if (url.pathname.startsWith(MEDIA_PREFIX) && request.method !== 'GET' && request.method !== 'HEAD') {
      return response(request, env, 'Method not allowed', 405, { Allow: 'GET, HEAD' })
    }
    if (mediaKey && (request.method === 'GET' || request.method === 'HEAD')) {
      const object = request.method === 'HEAD'
        ? await env.MEDIA_BUCKET.head(mediaKey)
        : await env.MEDIA_BUCKET.get(mediaKey)
      if (!object) return response(request, env, 'Not found', 404)

      const contentType = object.httpMetadata?.contentType?.toLowerCase()
      if (!contentType || !ALLOWED_CONTENT_TYPES.has(contentType)) {
        return response(request, env, 'Unsupported media type', 415)
      }

      const headers = new Headers({
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Disposition': 'inline',
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
      })
      if (object.httpEtag) headers.set('ETag', object.httpEtag)
      if (object.size !== undefined) headers.set('Content-Length', String(object.size))
      return response(request, env, request.method === 'HEAD' ? null : object.body, 200, headers)
    }

    if (url.pathname === '/api/auth-check' && request.method === 'GET') {
      if (!(await isAuthorized(request, env))) {
        return errorResponse(request, env, 'Cloudflare Access authorization required', 401)
      }
      return response(request, env, JSON.stringify({ authorized: true }), 200, {
        'Content-Type': 'application/json; charset=utf-8',
      })
    }

    if (url.pathname === '/api/catalog' && request.method === 'GET') {
      const collections = await Promise.all(['albums', 'channels', 'models'].map(async (name) => {
        const object = await env.MEDIA_BUCKET.get(`catalog/${name}.json`)
        if (!object) return [name, []]
        try {
          const records = await object.json()
          return [name, Array.isArray(records) ? records : []]
        } catch (error) {
          console.error(`Could not read the ${name} catalog from R2.`, error)
          throw error
        }
      }))
      return response(request, env, JSON.stringify(Object.fromEntries(collections)), 200, {
        'Cache-Control': 'public, max-age=60',
        'Content-Type': 'application/json; charset=utf-8',
      })
    }

    const catalogCollection = validKey(url.pathname, CATALOG_PREFIX)
    if (catalogCollection && request.method === 'POST') {
      if (!(await isAuthorized(request, env))) {
        return errorResponse(request, env, 'Cloudflare Access authorization required', 401)
      }
      if (!['albums', 'channels', 'models'].includes(catalogCollection)) {
        return errorResponse(request, env, 'Unknown catalog collection', 404)
      }
      let form
      try {
        form = await request.formData()
      } catch {
        return errorResponse(request, env, 'Expected multipart form data', 400)
      }
      const raw = form.get('catalog')
      if (typeof raw !== 'string' || raw.length > 2 * 1024 * 1024) {
        return errorResponse(request, env, 'Invalid or oversized catalog', 413)
      }
      let records
      try {
        records = JSON.parse(raw)
      } catch {
        return errorResponse(request, env, 'Catalog must contain valid JSON', 400)
      }
      if (!Array.isArray(records)) {
        return errorResponse(request, env, 'Catalog must be an array', 400)
      }
      await env.MEDIA_BUCKET.put(`catalog/${catalogCollection}.json`, JSON.stringify(records), {
        httpMetadata: {
          contentType: 'application/json; charset=utf-8',
          cacheControl: 'no-store',
        },
      })
      return response(request, env, JSON.stringify({ saved: records.length }), 200, {
        'Content-Type': 'application/json; charset=utf-8',
      })
    }

    if (url.pathname === UPLOAD_PREFIX.slice(0, -1) && request.method === 'POST') {
      if (!(await isAuthorized(request, env))) {
        return errorResponse(request, env, 'Cloudflare Access authorization required', 401)
      }
      const contentLength = Number(request.headers.get('Content-Length'))
      if (contentLength > MAX_UPLOAD_SIZE + 1024 * 1024) {
        return errorResponse(request, env, 'Image exceeds the 25 MB upload limit', 413)
      }

      let form
      try {
        form = await request.formData()
      } catch {
        return errorResponse(request, env, 'Expected multipart form data', 400)
      }
      const file = form.get('file')
      const albumId = String(form.get('albumId') || '')
      if (!file || typeof file.arrayBuffer !== 'function' || !file.size) {
        return errorResponse(request, env, 'Choose a non-empty image file', 400)
      }
      if (file.size > MAX_UPLOAD_SIZE) {
        return errorResponse(request, env, 'Image exceeds the 25 MB upload limit', 413)
      }
      if (!/^[a-zA-Z0-9_-]{1,100}$/.test(albumId)) {
        return errorResponse(request, env, 'Invalid album identifier', 400)
      }
      const contentType = file.type.toLowerCase()
      if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
        return errorResponse(request, env, 'Unsupported image type', 415)
      }

      const key = `albums/${albumId}/${crypto.randomUUID()}.${FILE_EXTENSIONS[contentType]}`
      await env.MEDIA_BUCKET.put(key, await file.arrayBuffer(), {
        httpMetadata: {
          contentType,
          cacheControl: 'public, max-age=31536000, immutable',
        },
      })
      const encodedKey = key.split('/').map(encodeURIComponent).join('/')
      return response(request, env, JSON.stringify({
        key,
        url: `${env.PUBLIC_MEDIA_ORIGIN || url.origin}${MEDIA_PREFIX}${encodedKey}`,
        size: file.size,
        contentType,
      }), 201, { 'Content-Type': 'application/json; charset=utf-8' })
    }

    if (url.pathname === `${UPLOAD_PREFIX.slice(0, -1)}/delete` && request.method === 'POST') {
      if (!(await isAuthorized(request, env))) {
        return errorResponse(request, env, 'Cloudflare Access authorization required', 401)
      }
      let form
      try {
        form = await request.formData()
      } catch {
        return errorResponse(request, env, 'Expected multipart form data', 400)
      }
      const key = String(form.get('key') || '')
      if (!key.startsWith('albums/') || !validKey(`/media/${encodeURIComponent(key)}`, MEDIA_PREFIX)) {
        return errorResponse(request, env, 'Invalid media object key', 400)
      }
      await env.MEDIA_BUCKET.delete(key)
      return response(request, env, JSON.stringify({ deleted: true }), 200, {
        'Content-Type': 'application/json; charset=utf-8',
      })
    }

    const albumId = validKey(url.pathname, ALBUM_PREFIX)
    if (albumId && albumId.endsWith('/delete') && request.method === 'POST') {
      if (!(await isAuthorized(request, env))) {
        return errorResponse(request, env, 'Cloudflare Access authorization required', 401)
      }
      const id = albumId.slice(0, -'/delete'.length)
      if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id)) {
        return errorResponse(request, env, 'Invalid album identifier', 400)
      }
      const prefix = `albums/${id}/`
      let cursor
      do {
        const page = await env.MEDIA_BUCKET.list({ prefix, cursor })
        if (page.objects.length) {
          await env.MEDIA_BUCKET.delete(page.objects.map((object) => object.key))
        }
        cursor = page.truncated ? page.cursor : undefined
      } while (cursor)
      return response(request, env, JSON.stringify({ deleted: true }), 200, {
        'Content-Type': 'application/json; charset=utf-8',
      })
    }

    if (url.pathname.startsWith('/api/')) {
      return response(request, env, 'Method not allowed', 405, {
        Allow: 'GET, POST, OPTIONS',
      })
    }
    return response(request, env, 'Not found', 404)
  },
}
