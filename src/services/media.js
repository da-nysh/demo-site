export const PUBLIC_MEDIA_GATEWAY_URL = (
  import.meta.env.VITE_PUBLIC_MEDIA_GATEWAY_URL ||
  'https://demo-site-public-media.dbro39265.workers.dev'
).replace(/\/+$/, '')

export const ADMIN_MEDIA_GATEWAY_URL = (
  import.meta.env.VITE_MEDIA_GATEWAY_URL ||
  'https://demo-site-media-gateway.dbro39265.workers.dev'
).replace(/\/+$/, '')

async function gatewayFetch(baseUrl, path, options) {
  try {
    return await fetch(`${baseUrl}${path}`, options)
  } catch (error) {
    console.error(`Media gateway request failed for ${path}.`, error)
    throw new Error('Could not reach the media gateway. Check its public-read and Cloudflare Access path settings.', { cause: error })
  }
}

async function readResponse(response) {
  if (response.redirected && !(response.headers.get('Content-Type') || '').includes('application/json')) {
    throw new Error('Cloudflare Access redirected the media request. Sign in and retry, and ensure public media routes bypass Access.')
  }
  if (!response.ok) {
    let message = `Media service returned HTTP ${response.status}`
    const contentType = response.headers.get('Content-Type') || ''
    if (contentType.includes('application/json')) {
      const body = await response.json()
      if (body.error) message = body.error
    }
    if (response.status === 401 || response.redirected) {
      message = 'Authorize Cloudflare Access for the media gateway, then retry.'
    }
    throw new Error(message)
  }
  if (!(response.headers.get('Content-Type') || '').includes('application/json')) {
    throw new Error('The media gateway returned an unexpected response. Check its Cloudflare Access path configuration.')
  }
  return response.json()
}

export async function uploadMedia(file, albumId) {
  const form = new FormData()
  form.set('file', file, file.name)
  form.set('albumId', albumId)
  const response = await gatewayFetch(ADMIN_MEDIA_GATEWAY_URL, '/api/uploads', {
    method: 'POST',
    credentials: 'include',
    body: form,
  })
  return readResponse(response)
}

export async function saveCatalog(collection, records) {
  const form = new FormData()
  form.set('catalog', JSON.stringify(records))
  const response = await gatewayFetch(ADMIN_MEDIA_GATEWAY_URL, `/api/catalog/${collection}`, {
    method: 'POST',
    credentials: 'include',
    body: form,
  })
  return readResponse(response)
}

export async function deleteAlbumMedia(albumId) {
  const response = await gatewayFetch(ADMIN_MEDIA_GATEWAY_URL, `/api/albums/${encodeURIComponent(albumId)}/delete`, {
    method: 'POST',
    credentials: 'include',
  })
  return readResponse(response)
}

export async function deleteMediaObject(key) {
  const form = new FormData()
  form.set('key', key)
  const response = await gatewayFetch(ADMIN_MEDIA_GATEWAY_URL, '/api/uploads/delete', {
    method: 'POST',
    credentials: 'include',
    body: form,
  })
  return readResponse(response)
}

export async function loadCatalog() {
  const response = await gatewayFetch(PUBLIC_MEDIA_GATEWAY_URL, '/api/catalog')
  return readResponse(response)
}

export function mediaAuthorizationUrl() {
  return `${ADMIN_MEDIA_GATEWAY_URL}/api/auth-check`
}
