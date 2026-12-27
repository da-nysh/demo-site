import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import worker from './worker.js'

function makeEnv(object) {
  return {
    MEDIA_BUCKET: {
      async get(key) {
        return object ? { ...object, key, body: 'image-bytes' } : null
      },
      async head(key) {
        return object ? { ...object, key } : null
      },
    },
  }
}

const imageMetadata = {
  httpMetadata: { contentType: 'image/jpeg' },
  httpEtag: '"etag"',
  size: 11,
}

describe('private media gateway', () => {
  it('serves an allowed image object with private response headers', async () => {
    const response = await worker.fetch(
      new Request('https://media.example.workers.dev/media/gallery/cover.jpg'),
      makeEnv(imageMetadata),
    )

    assert.equal(response.status, 200)
    assert.equal(await response.text(), 'image-bytes')
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store')
    assert.equal(response.headers.get('Content-Type'), 'image/jpeg')
    assert.equal(response.headers.get('ETag'), '"etag"')
  })

  it('rejects unsupported methods and object types', async () => {
    const post = await worker.fetch(
      new Request('https://media.example.workers.dev/media/cover.jpg', {
        method: 'POST',
      }),
      makeEnv(imageMetadata),
    )
    const html = await worker.fetch(
      new Request('https://media.example.workers.dev/media/page.html'),
      makeEnv({ httpMetadata: { contentType: 'text/html' } }),
    )

    assert.equal(post.status, 405)
    assert.equal(post.headers.get('Allow'), 'GET, HEAD')
    assert.equal(html.status, 415)
  })

  it('does not expose malformed, traversal, or missing object keys', async () => {
    const malformed = await worker.fetch(
      new Request('https://media.example.workers.dev/media/%E0%A4%A'),
      makeEnv(imageMetadata),
    )
    const traversal = await worker.fetch(
      new Request('https://media.example.workers.dev/media/%2e%2e/private.jpg'),
      makeEnv(imageMetadata),
    )
    const missing = await worker.fetch(
      new Request('https://media.example.workers.dev/media/missing.jpg'),
      makeEnv(null),
    )

    assert.equal(malformed.status, 404)
    assert.equal(traversal.status, 404)
    assert.equal(missing.status, 404)
  })

  it('returns headers without an object body for HEAD requests', async () => {
    const response = await worker.fetch(
      new Request('https://media.example.workers.dev/media/cover.jpg', {
        method: 'HEAD',
      }),
      makeEnv(imageMetadata),
    )

    assert.equal(response.status, 200)
    assert.equal(response.headers.get('Content-Length'), '11')
    assert.equal(await response.text(), '')
  })
})
