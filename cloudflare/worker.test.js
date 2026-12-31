import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { Buffer } from 'node:buffer'
import worker from './worker.js'

const clientId = 'studio-web-client'
const adminEmail = 'owner@gmail.com'
const allowedEmail = 'gallery.viewer@gmail.com'
const origin = 'https://site.example'
const signingKeys = await webcrypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true,
  ['sign', 'verify'],
)
const publicJwk = { ...await webcrypto.subtle.exportKey('jwk', signingKeys.publicKey), kid: 'google-test-key' }

function makeEnv(initialObjects = {}) {
  const objects = new Map(Object.entries(initialObjects))
  return {
    objects,
    MEDIA_BUCKET: {
      async get(key) {
        const object = objects.get(key)
        if (!object) return null
        return {
          ...object,
          key,
          body: object.body || 'image-bytes',
          async json() {
            return JSON.parse(object.body)
          },
        }
      },
      async head(key) {
        return objects.get(key) ? { ...objects.get(key), key } : null
      },
      async put(key, body, options) {
        const value = body instanceof ArrayBuffer ? new TextDecoder().decode(body) : String(body)
        objects.set(key, {
          key,
          body: value,
          size: body.byteLength ?? value.length,
          httpMetadata: options.httpMetadata,
        })
      },
      async delete(keys) {
        for (const key of Array.isArray(keys) ? keys : [keys]) objects.delete(key)
      },
      async list({ prefix }) {
        return {
          objects: [...objects.keys()].filter((key) => key.startsWith(prefix)).map((key) => ({ key })),
          truncated: false,
        }
      },
    },
  }
}

const testEnv = {
  GOOGLE_CLIENT_ID: clientId,
  SESSION_SECRET: 'test-session-secret-with-enough-entropy',
  GOOGLE_ALLOWED_DOMAINS: 'gmail.com',
  GOOGLE_ADMIN_EMAILS: adminEmail,
  ALLOWED_ORIGINS: origin,
  PUBLIC_MEDIA_ORIGIN: 'https://public-media.example.workers.dev',
}

function base64url(value) {
  return Buffer.from(value).toString('base64url')
}

async function makeGoogleToken(email = adminEmail, overrides = {}) {
  const header = base64url(JSON.stringify({ alg: 'RS256', kid: publicJwk.kid, typ: 'JWT' }))
  const claims = base64url(JSON.stringify({
    iss: 'https://accounts.google.com',
    aud: clientId,
    exp: Math.floor(Date.now() / 1000) + 300,
    iat: Math.floor(Date.now() / 1000),
    email,
    email_verified: true,
    name: 'Gallery User',
    ...overrides,
  }))
  const unsigned = `${header}.${claims}`
  const signature = await webcrypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    signingKeys.privateKey,
    new TextEncoder().encode(unsigned),
  )
  return `${unsigned}.${Buffer.from(signature).toString('base64url')}`
}

function mockGoogleKeys(t) {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ keys: [publicJwk] }))
}

describe('R2 media gateway Google authentication', () => {
  it('requires an allowed Google identity to read the catalog and media', async (t) => {
    const env = {
      ...makeEnv({
        'gallery/cover.jpg': {
          body: 'image-bytes',
          httpMetadata: { contentType: 'image/jpeg' },
          size: 11,
        },
      }),
      ...testEnv,
    }
    const catalogRequest = new Request('https://media.example.workers.dev/api/catalog')
    const deniedCatalog = await worker.fetch(catalogRequest, env)
    const deniedMedia = await worker.fetch(
      new Request('https://media.example.workers.dev/media/gallery/cover.jpg'),
      env,
    )
    assert.equal(deniedCatalog.status, 401)
    assert.equal(deniedMedia.status, 401)

    mockGoogleKeys(t)
    const token = await makeGoogleToken(allowedEmail)
    const catalog = await worker.fetch(new Request(catalogRequest, {
      headers: { Authorization: `Bearer ${token}`, Origin: origin },
    }), env)
    const media = await worker.fetch(new Request(
      'https://media.example.workers.dev/media/gallery/cover.jpg',
      { headers: { Authorization: `Bearer ${token}`, Origin: origin } },
    ), env)
    const head = await worker.fetch(new Request(
      'https://media.example.workers.dev/media/gallery/cover.jpg',
      { method: 'HEAD', headers: { Authorization: `Bearer ${token}`, Origin: origin } },
    ), env)

    assert.deepEqual(await catalog.json(), { albums: [], channels: [], models: [] })
    assert.equal(media.status, 200)
    assert.equal(await media.text(), 'image-bytes')
    assert.equal(media.headers.get('Cache-Control'), 'private, max-age=31536000, immutable')
    assert.equal(media.headers.get('Access-Control-Allow-Origin'), origin)
    assert.equal(media.headers.get('Access-Control-Allow-Headers'), 'Authorization, Content-Type')
    assert.equal(head.status, 200)
    assert.equal(await head.text(), '')
  })

  it('rejects unverified, expired, and non-allowlisted Google accounts', async (t) => {
    mockGoogleKeys(t)
    const env = { ...makeEnv(), ...testEnv }
    const request = new Request('https://media.example.workers.dev/api/catalog')
    const invalidTokens = [
      await makeGoogleToken('visitor@example.org'),
      await makeGoogleToken(adminEmail, { email_verified: false }),
      await makeGoogleToken(adminEmail, { email_verified: 'false' }),
      await makeGoogleToken(adminEmail, { exp: Math.floor(Date.now() / 1000) - 1 }),
      await makeGoogleToken(adminEmail, { aud: 'another-client' }),
    ]

    for (const token of invalidTokens) {
      const response = await worker.fetch(new Request(request, {
        headers: { Authorization: `Bearer ${token}` },
      }), env)
      assert.equal(response.status, 401)
    }
  })

  it('allows only the listed admin to upload and mutate the catalog', async (t) => {
    mockGoogleKeys(t)
    const env = { ...makeEnv(), ...testEnv }
    const viewerToken = await makeGoogleToken(allowedEmail)
    const viewerForm = new FormData()
    viewerForm.set('catalog', '[]')
    const viewerResponse = await worker.fetch(new Request(
      'https://media.example.workers.dev/api/catalog/albums',
      { method: 'POST', headers: { Authorization: `Bearer ${viewerToken}` }, body: viewerForm },
    ), env)
    assert.equal(viewerResponse.status, 403)

    const adminToken = await makeGoogleToken()
    const uploadForm = new FormData()
    uploadForm.set('albumId', 'album-1')
    uploadForm.set('file', new Blob(['png bytes'], { type: 'image/png' }), 'cover.png')
    const upload = await worker.fetch(new Request('https://media.example.workers.dev/api/uploads', {
      method: 'POST',
      headers: { Origin: origin, Authorization: `Bearer ${adminToken}` },
      body: uploadForm,
    }), env)
    const uploaded = await upload.json()

    assert.equal(upload.status, 201)
    assert.match(uploaded.key, /^albums\/album-1\/[a-f0-9-]+\.png$/)
    assert.equal(uploaded.url, `https://public-media.example.workers.dev/media/${uploaded.key}`)
    assert.equal(env.objects.get(uploaded.key).httpMetadata.contentType, 'image/png')

    const catalogForm = new FormData()
    catalogForm.set('catalog', JSON.stringify([{ id: 'album-1', name: 'Published album' }]))
    const catalogResponse = await worker.fetch(new Request(
      'https://media.example.workers.dev/api/catalog/albums',
      { method: 'POST', headers: { Authorization: `Bearer ${adminToken}` }, body: catalogForm },
    ), env)
    assert.equal(catalogResponse.status, 200)
    assert.deepEqual(JSON.parse(env.objects.get('catalog/albums.json').body), [
      { id: 'album-1', name: 'Published album' },
    ])

    const deleteResponse = await worker.fetch(new Request(
      'https://media.example.workers.dev/api/albums/album-1/delete',
      { method: 'POST', headers: { Authorization: `Bearer ${adminToken}` } },
    ), env)
    assert.equal(deleteResponse.status, 200)
  })

  it('serves sign-in configuration without exposing restricted catalog data', async () => {
    const env = { ...makeEnv(), ...testEnv }
    const config = await worker.fetch(new Request('https://media.example.workers.dev/api/config'), env)
    const missingConfig = await worker.fetch(new Request('https://media.example.workers.dev/api/config'), makeEnv())

    assert.deepEqual(await config.json(), { googleClientId: clientId, sessionConfigured: true })
    assert.equal(missingConfig.status, 503)
  })

  it('returns account details only after validating an allowed Google token', async (t) => {
    mockGoogleKeys(t)
    const env = { ...makeEnv(), ...testEnv }
    const token = await makeGoogleToken(allowedEmail)
    const response = await worker.fetch(new Request('https://media.example.workers.dev/api/auth-check', {
      headers: { Authorization: `Bearer ${token}` },
    }), env)

    assert.equal(response.status, 200)
    const identity = await response.json()
    assert.deepEqual({
      authorized: identity.authorized,
      email: identity.email,
      name: identity.name,
      picture: identity.picture,
      isAdmin: identity.isAdmin,
    }, {
      authorized: true,
      email: allowedEmail,
      name: 'Gallery User',
      picture: '',
      isAdmin: false,
    })
    assert.ok(identity.expiresAt > Date.now())
  })

  it('creates, renews, and clears an HttpOnly session cookie', async (t) => {
    mockGoogleKeys(t)
    const env = { ...makeEnv(), ...testEnv }
    const token = await makeGoogleToken(allowedEmail)
    const signedIn = await worker.fetch(new Request('https://media.example.workers.dev/api/session', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, Origin: origin },
    }), env)
    assert.equal(signedIn.status, 200)
    const setCookie = signedIn.headers.get('Set-Cookie')
    assert.match(setCookie, /HttpOnly/)
    assert.match(setCookie, /Secure/)
    assert.match(setCookie, /SameSite=None/)
    const cookiePair = setCookie.split(';', 1)[0]

    const catalog = await worker.fetch(new Request('https://media.example.workers.dev/api/catalog', {
      headers: { Cookie: cookiePair, Origin: origin },
    }), env)
    assert.equal(catalog.status, 200)

    const restored = await worker.fetch(new Request('https://media.example.workers.dev/api/session', {
      headers: { Cookie: cookiePair, Origin: origin },
    }), env)
    assert.equal(restored.status, 200)
    assert.ok(restored.headers.get('Set-Cookie'))

    const signedOut = await worker.fetch(new Request('https://media.example.workers.dev/api/session', {
      method: 'DELETE', headers: { Cookie: cookiePair, Origin: origin },
    }), env)
    assert.match(signedOut.headers.get('Set-Cookie'), /Max-Age=0/)
  })

  it('rejects unsupported media methods and malformed object keys', async () => {
    const env = { ...makeEnv(), ...testEnv }
    const post = await worker.fetch(
      new Request('https://media.example.workers.dev/media/cover.jpg', { method: 'POST' }),
      env,
    )
    const malformed = await worker.fetch(
      new Request('https://media.example.workers.dev/media/%E0%A4%A'),
      env,
    )

    assert.equal(post.status, 405)
    assert.equal(malformed.status, 404)
  })
})
