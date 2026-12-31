export const PUBLIC_MEDIA_GATEWAY_URL = (
  import.meta.env.VITE_PUBLIC_MEDIA_GATEWAY_URL ||
  'https://demo-site-public-media.dbro39265.workers.dev'
).replace(/\/+$/, '')

const THUMBNAIL_MAX_EDGE = 640

export async function createThumbnailFile(file) {
  if (!file?.type?.startsWith('image/')) return null

  let bitmap
  try {
    bitmap = await createImageBitmap(file)
    const scale = Math.min(1, THUMBNAIL_MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d', { alpha: true })
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.88))
    if (!blob) return null
    return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.webp`, { type: 'image/webp' })
  } catch {
    return null
  } finally {
    bitmap?.close()
  }
}

async function gatewayFetch(path, token, options = {}) {
  const headers = new Headers(options.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  try {
    return await fetch(`${PUBLIC_MEDIA_GATEWAY_URL}${path}`, {
      ...options,
      headers,
      credentials: 'include',
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    console.error(`Media gateway request failed for ${path}.`, error)
    throw new Error('Could not reach the media gateway. Check the network and retry.', { cause: error })
  }
}

function wait(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, milliseconds)
    signal?.addEventListener('abort', () => {
      window.clearTimeout(timer)
      reject(new DOMException('Request aborted', 'AbortError'))
    }, { once: true })
  })
}

async function retryRequest(operation, { attempts = 3, signal } = {}) {
  let lastError
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (signal?.aborted) throw new DOMException('Request aborted', 'AbortError')
    try {
      return await operation()
    } catch (error) {
      lastError = error
      const retryable = !error.status || error.status === 408 || error.status === 429 || error.status >= 500
      if (!retryable || attempt === attempts - 1) throw error
      await wait(200 * (attempt + 1), signal)
    }
  }
  throw lastError
}

async function readJsonResponse(response) {
  if (response.redirected) {
    throw new Error('The media gateway redirected the request unexpectedly. Check its authentication configuration.')
  }
  if (!response.ok) {
    let message = `Media service returned HTTP ${response.status}`
    if ((response.headers.get('Content-Type') || '').includes('application/json')) {
      const body = await response.json()
      if (body.error) message = body.error
    }
    const error = new Error(message)
    error.status = response.status
    throw error
  }
  if (!(response.headers.get('Content-Type') || '').includes('application/json')) {
    throw new Error('The media gateway returned an unexpected response.')
  }
  return response.json()
}

export async function loadGoogleConfig() {
  return retryRequest(async () => readJsonResponse(await gatewayFetch('/api/config', null, { cache: 'no-store' })))
}

export async function verifyGoogleCredential(token) {
  return retryRequest(async () => readJsonResponse(await gatewayFetch('/api/session', token, { method: 'POST' })))
}

export async function restoreGoogleSession() {
  return retryRequest(async () => readJsonResponse(await gatewayFetch('/api/session')))
}

export async function endGoogleSession() {
  return readJsonResponse(await gatewayFetch('/api/session', null, { method: 'DELETE' }))
}

export async function loadCatalog(token) {
  return retryRequest(async () => readJsonResponse(await gatewayFetch('/api/catalog', token)))
}

export async function fetchMediaAsset(url, token, signal) {
  const mediaUrl = new URL(url, PUBLIC_MEDIA_GATEWAY_URL)
  if (mediaUrl.origin !== PUBLIC_MEDIA_GATEWAY_URL || !mediaUrl.pathname.startsWith('/media/')) {
    throw new Error('Media URL is not served by the authenticated media gateway.')
  }
  const request = new Request(mediaUrl.toString())
  const mediaCache = globalThis.caches ? await globalThis.caches.open('site-media-v1') : null
  let response = await mediaCache?.match(request)

  if (!response) {
    response = await retryRequest(() => gatewayFetch(`${mediaUrl.pathname}${mediaUrl.search}`, token, { signal }), { signal })
    if (response.ok) await mediaCache?.put(request, response.clone())
  }
  if (!response.ok) {
    let message = `Media request returned HTTP ${response.status}`
    if ((response.headers.get('Content-Type') || '').includes('application/json')) {
      const body = await response.json()
      if (body.error) message = body.error
    }
    throw new Error(message)
  }
  const contentType = response.headers.get('Content-Type') || ''
  if (!contentType.startsWith('image/') && !contentType.startsWith('video/')) {
    throw new Error('The media gateway returned a non-media response.')
  }
  return response.blob()
}

export async function uploadMedia(file, albumId, token) {
  const form = new FormData()
  form.set('file', file, file.name)
  form.set('albumId', albumId)
  return readJsonResponse(await gatewayFetch('/api/uploads', null, {
    method: 'POST',
    body: form,
  }))
}

export async function saveCatalog(collection, records, token) {
  const form = new FormData()
  form.set('catalog', JSON.stringify(records))
  return readJsonResponse(await gatewayFetch(`/api/catalog/${collection}`, null, {
    method: 'POST',
    body: form,
  }))
}

export async function deleteAlbumMedia(albumId, token) {
  return readJsonResponse(await gatewayFetch(`/api/albums/${encodeURIComponent(albumId)}/delete`, null, {
    method: 'POST',
  }))
}

export async function deleteMediaObject(key, token) {
  const form = new FormData()
  form.set('key', key)
  return readJsonResponse(await gatewayFetch('/api/uploads/delete', null, {
    method: 'POST',
    body: form,
  }))
}
