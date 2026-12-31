const MEDIA_PREFIX = '/media/'
const UPLOAD_PREFIX = '/api/uploads/'
const ALBUM_PREFIX = '/api/albums/'
const CATALOG_PREFIX = '/api/catalog/'
const SESSION_COOKIE = '__Host-gallery_session'
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30
const MAX_KEY_LENGTH = 1024
const MAX_UPLOAD_SIZE = 25 * 1024 * 1024
const ALLOWED_CONTENT_TYPES = new Set([
  'image/avif',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/ogg',
  'video/webm',
])
const FILE_EXTENSIONS = {
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/ogg': 'ogv',
  'video/webm': 'webm',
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
    'Access-Control-Allow-Methods': 'GET, HEAD, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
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

function encodeBase64Url(value) {
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function signSession(payload, secret) {
  if (!secret) throw new Error('SESSION_SECRET is not configured')
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
  const body = encodeBase64Url(JSON.stringify(payload))
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))
  return `${body}.${encodeBase64Url(new Uint8Array(signature))}`
}

async function readSession(request, env) {
  const raw = request.headers.get('Cookie') || ''
  const cookie = raw.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`))
  if (!cookie || !env.SESSION_SECRET) return null
  const value = cookie.slice(SESSION_COOKIE.length + 1)
  const [body, encodedSignature] = value.split('.')
  if (!body || !encodedSignature) return null
  try {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
    if (!await crypto.subtle.verify('HMAC', key, base64UrlToBytes(encodedSignature), new TextEncoder().encode(body))) return null
    const session = decodeJwtPart(body)
    if (!session.exp || session.exp <= Date.now() / 1000 || !isAllowedEmail(session.email, env)) return null
    return session
  } catch {
    return null
  }
}

function sessionCookie(value, maxAge = SESSION_TTL_SECONDS) {
  return `${SESSION_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None`
}

async function authenticatedIdentity(request, env) {
  const session = await readSession(request, env)
  if (session) return { ...session, exp: session.exp }
  return verifyGoogleIdentity(request, env)
}

async function googleKeys() {
  const url = 'https://www.googleapis.com/oauth2/v3/certs'
  const cache = globalThis.caches?.default
  const cacheKey = new Request(url)
  let cached = await cache?.match(cacheKey)
  if (!cached) {
    const fetched = await fetch(url)
    if (!fetched.ok) throw new Error(`Google returned HTTP ${fetched.status} while fetching signing keys`)
    cached = fetched.clone()
    if (cache) await cache.put(cacheKey, cached.clone())
  }
  const document = await cached.json()
  return document.keys
}

async function verifyGoogleIdentity(request, env) {
  const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1]
  if (!token || !env.GOOGLE_CLIENT_ID) return null
  try {
    const [encodedHeader, encodedClaims, encodedSignature] = token.split('.')
    if (!encodedHeader || !encodedClaims || !encodedSignature) return null
    const header = decodeJwtPart(encodedHeader)
    const claims = decodeJwtPart(encodedClaims)
    const now = Date.now() / 1000
    const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
    if (
      header.alg !== 'RS256' ||
      !['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss) ||
      !audience.includes(env.GOOGLE_CLIENT_ID) ||
      !Number.isFinite(claims.exp) ||
      claims.exp <= now ||
      !Number.isFinite(claims.iat) ||
      (claims.nbf && claims.nbf > now) ||
      claims.iat > now + 60 ||
      !(claims.email_verified === true || claims.email_verified === 'true') ||
      typeof claims.email !== 'string'
    ) {
      return null
    }

    const jwk = (await googleKeys()).find((key) => key.kid === header.kid)
    if (!jwk) return null
    const publicKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    )
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      publicKey,
      base64UrlToBytes(encodedSignature),
      new TextEncoder().encode(`${encodedHeader}.${encodedClaims}`),
    )
    if (!valid) return null
    return { ...claims, email: claims.email.trim().toLowerCase() }
  } catch (error) {
    console.error('Google sign-in token verification failed.', error)
    return null
  }
}

function isAllowedEmail(email, env) {
  const exactEmails = (env.GOOGLE_ALLOWED_EMAILS || '').split(',').map((value) => value.trim().toLowerCase()).filter(Boolean)
  const allowedDomains = (env.GOOGLE_ALLOWED_DOMAINS || '').split(',').map((value) => value.trim().toLowerCase().replace(/^@/, '')).filter(Boolean)
  return exactEmails.includes(email) || allowedDomains.some((domain) => email.endsWith(`@${domain}`))
}

function isAdminEmail(email, env) {
  return (env.GOOGLE_ADMIN_EMAILS || '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)
    .includes(email)
}

async function requireGoogleAdmin(request, env) {
  const identity = await authenticatedIdentity(request, env)
  if (!identity || !isAllowedEmail(identity.email, env)) {
    return { error: errorResponse(request, env, 'Google sign-in is required or this account is not allowed', 401) }
  }
  if (!isAdminEmail(identity.email, env)) {
    return { error: errorResponse(request, env, 'Studio access is restricted to administrators', 403) }
  }
  return { identity }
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

    if (url.pathname === '/api/config' && request.method === 'GET') {
      if (!env.GOOGLE_CLIENT_ID) {
        return errorResponse(request, env, 'Google sign-in has not been configured', 503)
      }
      return response(request, env, JSON.stringify({
        googleClientId: env.GOOGLE_CLIENT_ID,
        sessionConfigured: Boolean(env.SESSION_SECRET),
      }), 200, {
        'Cache-Control': 'public, max-age=300',
        'Content-Type': 'application/json; charset=utf-8',
      })
    }

    if (url.pathname === '/api/session' && request.method === 'POST') {
      const identity = await verifyGoogleIdentity(request, env)
      if (!identity || !isAllowedEmail(identity.email, env)) {
        return errorResponse(request, env, 'This Google account is not allowed to sign in', 403)
      }
      if (!env.SESSION_SECRET) return errorResponse(request, env, 'Session service is not configured', 503)
      const now = Math.floor(Date.now() / 1000)
      const session = {
        email: identity.email,
        name: identity.name || '',
        picture: identity.picture || '',
        isAdmin: isAdminEmail(identity.email, env),
        iat: now,
        exp: now + SESSION_TTL_SECONDS,
      }
      const signed = await signSession(session, env.SESSION_SECRET)
      return response(request, env, JSON.stringify({
        authorized: true,
        email: session.email,
        name: session.name,
        picture: session.picture,
        isAdmin: session.isAdmin,
        expiresAt: session.exp * 1000,
      }), 200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Set-Cookie': sessionCookie(signed),
      })
    }

    if (url.pathname === '/api/session' && request.method === 'GET') {
      const identity = await readSession(request, env)
      if (!identity) return errorResponse(request, env, 'Session is not active', 401)
      const now = Math.floor(Date.now() / 1000)
      const renewed = { ...identity, exp: now + SESSION_TTL_SECONDS }
      const signed = await signSession(renewed, env.SESSION_SECRET)
      return response(request, env, JSON.stringify({
        authorized: true,
        email: renewed.email,
        name: renewed.name || '',
        picture: renewed.picture || '',
        isAdmin: renewed.isAdmin,
        expiresAt: renewed.exp * 1000,
      }), 200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Set-Cookie': sessionCookie(signed),
      })
    }

    if (url.pathname === '/api/session' && request.method === 'DELETE') {
      return response(request, env, JSON.stringify({ signedOut: true }), 200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Set-Cookie': sessionCookie('', 0),
      })
    }

    if (url.pathname === '/api/session') {
      return response(request, env, 'Method not allowed', 405, { Allow: 'GET, POST, DELETE, OPTIONS' })
    }

    const mediaKey = validKey(url.pathname, MEDIA_PREFIX)
    if (url.pathname.startsWith(MEDIA_PREFIX) && request.method !== 'GET' && request.method !== 'HEAD') {
      return response(request, env, 'Method not allowed', 405, { Allow: 'GET, HEAD' })
    }
    if (mediaKey && (request.method === 'GET' || request.method === 'HEAD')) {
      const identity = await authenticatedIdentity(request, env)
      if (!identity || !isAllowedEmail(identity.email, env)) {
        return errorResponse(request, env, 'Google sign-in is required or this account is not allowed', 401)
      }
      const object = request.method === 'HEAD'
        ? await env.MEDIA_BUCKET.head(mediaKey)
        : await env.MEDIA_BUCKET.get(mediaKey)
      if (!object) return response(request, env, 'Not found', 404)

      const contentType = object.httpMetadata?.contentType?.toLowerCase()
      if (!contentType || !ALLOWED_CONTENT_TYPES.has(contentType)) {
        return response(request, env, 'Unsupported media type', 415)
      }

      const headers = new Headers({
        // Media keys are UUID-based and immutable. Keep protected thumbnails
        // warm in the browser between navigations without making them public.
        'Cache-Control': 'private, max-age=31536000, immutable',
        'Content-Disposition': 'inline',
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        'Vary': 'Origin, Authorization',
      })
      if (object.httpEtag) headers.set('ETag', object.httpEtag)
      if (object.size !== undefined) headers.set('Content-Length', String(object.size))
      return response(request, env, request.method === 'HEAD' ? null : object.body, 200, headers)
    }

    if (url.pathname === '/api/auth-check' && request.method === 'GET') {
      const identity = await authenticatedIdentity(request, env)
      if (!identity || !isAllowedEmail(identity.email, env)) {
        return errorResponse(request, env, 'This Google account is not allowed to sign in', 403)
      }
      return response(request, env, JSON.stringify({
        authorized: true,
        email: identity.email,
        name: identity.name || '',
        picture: identity.picture || '',
        isAdmin: isAdminEmail(identity.email, env),
        expiresAt: identity.exp ? identity.exp * 1000 : Date.now() + SESSION_TTL_SECONDS * 1000,
      }), 200, {
        'Content-Type': 'application/json; charset=utf-8',
        ...(request.headers.get('Cookie')?.includes(`${SESSION_COOKIE}=`) ? { 'Set-Cookie': sessionCookie(await signSession({ ...identity, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS }, env.SESSION_SECRET)) } : {}),
      })
    }

    if (url.pathname === '/api/catalog' && request.method === 'GET') {
      const identity = await authenticatedIdentity(request, env)
      if (!identity || !isAllowedEmail(identity.email, env)) {
        return errorResponse(request, env, 'Google sign-in is required or this account is not allowed', 401)
      }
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
        'Cache-Control': 'private, no-store',
        'Content-Type': 'application/json; charset=utf-8',
        'Vary': 'Origin, Authorization',
      })
    }

    const catalogCollection = validKey(url.pathname, CATALOG_PREFIX)
    if (catalogCollection && request.method === 'POST') {
      const authorization = await requireGoogleAdmin(request, env)
      if (authorization.error) return authorization.error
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
      const authorization = await requireGoogleAdmin(request, env)
      if (authorization.error) return authorization.error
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
        return errorResponse(request, env, 'Choose a non-empty media file', 400)
      }
      if (file.size > MAX_UPLOAD_SIZE) {
        return errorResponse(request, env, 'Media exceeds the 25 MB upload limit', 413)
      }
      if (!/^[a-zA-Z0-9_-]{1,100}$/.test(albumId)) {
        return errorResponse(request, env, 'Invalid album identifier', 400)
      }
      const contentType = file.type.toLowerCase()
      if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
        return errorResponse(request, env, 'Unsupported media type', 415)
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
      const authorization = await requireGoogleAdmin(request, env)
      if (authorization.error) return authorization.error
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
      const authorization = await requireGoogleAdmin(request, env)
      if (authorization.error) return authorization.error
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
