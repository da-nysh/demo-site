import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { Buffer } from 'node:buffer'
import worker from './worker.js'

const teamDomain = 'team.example.cloudflareaccess.com'
const audience = 'media-app-audience'
const origin = 'https://site.example'
const signingKeys = await webcrypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true,
  ['sign', 'verify'],
)
const publicJwk = { ...await webcrypto.subtle.exportKey('jwk', signingKeys.publicKey), kid: 'test-key' }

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
  ACCESS_TEAM_DOMAIN: teamDomain,
  ACCESS_AUD: audience,
  ALLOWED_ORIGINS: origin,
  PUBLIC_MEDIA_ORIGIN: 'https://public-media.example.workers.dev',
}

function base64url(value) {
  return Buffer.from(value).toString('base64url')
}

async function makeAccessToken() {
  const header = base64url(JSON.stringify({ alg: 'RS256', kid: 'test-key', typ: 'JWT' }))
  const claims = base64url(JSON.stringify({
    iss: `https://${teamDomain}`,
    aud: [audience],
    exp: Math.floor(Date.now() / 1000) + 300,
    nbf: Math.floor(Date.now() / 1000) - 1,
  }))
  const unsigned = `${header}.${claims}`
  const signature = await webcrypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    signingKeys.privateKey,
    new TextEncoder().encode(unsigned),
  )
  return `${unsigned}.${Buffer.from(signature).toString('base64url')}`
}

function mockAccessKeys(t) {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ keys: [publicJwk] }))
}

describe('R2 media gateway', () => {
  it('serves valid media publicly with cache and CORS headers', async () => {
    const env = makeEnv({
      'gallery/cover.jpg': {
        httpMetadata: { contentType: 'image/jpeg' },
        httpEtag: '"etag"',
        size: 11,
      },
    })
    const response = await worker.fetch(
      new Request(`https://media.example.workers.dev/media/gallery/cover.jpg`, {
        headers: { Origin: origin },
      }),
      { ...env, ...testEnv },
    )

    assert.equal(response.status, 200)
    assert.equal(await response.text(), 'image-bytes')
    assert.equal(response.headers.get('Cache-Control'), 'public, max-age=31536000, immutable')
    assert.equal(response.headers.get('Content-Type'), 'image/jpeg')
    assert.equal(response.headers.get('ETag'), '"etag"')
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin)
    assert.equal(response.headers.get('Access-Control-Allow-Credentials'), 'true')
  })

  it('rejects unsupported methods, object types, and malformed keys', async () => {
    const env = makeEnv({
      'page.html': { httpMetadata: { contentType: 'text/html' } },
    })
    const post = await worker.fetch(
      new Request('https://media.example.workers.dev/media/cover.jpg', { method: 'POST' }),
      { ...env, ...testEnv },
    )
    const html = await worker.fetch(
      new Request('https://media.example.workers.dev/media/page.html'),
      { ...env, ...testEnv },
    )
    const malformed = await worker.fetch(
      new Request('https://media.example.workers.dev/media/%E0%A4%A'),
      { ...env, ...testEnv },
    )

    assert.equal(post.status, 405)
    assert.equal(html.status, 415)
    assert.equal(malformed.status, 404)
  })

  it('requires a valid Cloudflare Access JWT before accepting uploads', async (t) => {
    const env = { ...makeEnv(), ...testEnv }
    const form = new FormData()
    form.set('albumId', 'album-1')
    form.set('file', new Blob(['png bytes'], { type: 'image/png' }), 'cover.png')
    const request = new Request('https://media.example.workers.dev/api/uploads', {
      method: 'POST',
      headers: { Origin: origin },
      body: form,
    })
    const denied = await worker.fetch(request.clone(), env)
    assert.equal(denied.status, 401)

    mockAccessKeys(t)
    const token = await makeAccessToken()
    const authorizedRequest = new Request(request.clone())
    authorizedRequest.headers.set('Cf-Access-Jwt-Assertion', token)
    const allowed = await worker.fetch(authorizedRequest, env)
    const body = await allowed.json()

    assert.equal(allowed.status, 201)
    assert.match(body.key, /^albums\/album-1\/[a-f0-9-]+\.png$/)
    assert.equal(body.url, `https://public-media.example.workers.dev/media/${body.key}`)
    assert.equal(env.objects.get(body.key).httpMetadata.contentType, 'image/png')
  })

  it('persists catalog data and deletes album objects only for an authorized admin', async (t) => {
    mockAccessKeys(t)
    const token = await makeAccessToken()
    const env = {
      ...makeEnv({
        'albums/album-1/old.jpg': { httpMetadata: { contentType: 'image/jpeg' } },
        'catalog/albums.json': { body: '[]', httpMetadata: { contentType: 'application/json' } },
      }),
      ...testEnv,
    }
    const catalogForm = new FormData()
    catalogForm.set('catalog', JSON.stringify([{ id: 'album-1', name: 'Published album' }]))
    const catalogRequest = new Request('https://media.example.workers.dev/api/catalog/albums', {
      method: 'POST',
      headers: { 'Cf-Access-Jwt-Assertion': token },
      body: catalogForm,
    })
    const catalogResponse = await worker.fetch(catalogRequest, env)
    assert.equal(catalogResponse.status, 200)
    assert.deepEqual(JSON.parse(env.objects.get('catalog/albums.json').body), [
      { id: 'album-1', name: 'Published album' },
    ])

    const deleteResponse = await worker.fetch(new Request(
      'https://media.example.workers.dev/api/albums/album-1/delete',
      { method: 'POST', headers: { 'Cf-Access-Jwt-Assertion': token } },
    ), env)
    assert.equal(deleteResponse.status, 200)
    assert.equal(env.objects.has('albums/album-1/old.jpg'), false)
    assert.equal(env.objects.has('catalog/albums.json'), true)
  })

  it('returns a public empty catalog and handles HEAD media requests', async () => {
    const env = makeEnv({
      'cover.webp': { httpMetadata: { contentType: 'image/webp' }, size: 22 },
    })
    const catalog = await worker.fetch(
      new Request('https://media.example.workers.dev/api/catalog'),
      { ...env, ...testEnv },
    )
    const head = await worker.fetch(
      new Request('https://media.example.workers.dev/media/cover.webp', { method: 'HEAD' }),
      { ...env, ...testEnv },
    )

    assert.deepEqual(await catalog.json(), { albums: [], channels: [], models: [] })
    assert.equal(head.status, 200)
    assert.equal(head.headers.get('Content-Length'), '22')
    assert.equal(await head.text(), '')
  })
})
