import express from 'express'
import { parse } from 'parse5'
import { ZipFile } from 'yazl'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const app = express()
const port = Number(process.env.PORT || 8787)
const root = path.dirname(fileURLToPath(import.meta.url))
const mediaGatewayUrl = (
  process.env.PUBLIC_MEDIA_GATEWAY_URL ||
  'https://demo-site-public-media.dbro39265.workers.dev'
).replace(/\/+$/, '')
const maxImageBytes = 25 * 1024 * 1024
const maxImportImages = 100
const allowedImageTypes = new Set([
  'image/avif',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
])

app.use(express.json({ limit: '2mb' }))
app.use('/api', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', req.get('Origin') || '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Access-Control-Allow-Private-Network', 'true')
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})

const reactorHost = (hostname) =>
  /(^|\.)joyreactor\.com$/i.test(hostname) ||
  /(^|\.)joyreactor\.cc$/i.test(hostname) ||
  /(^|\.)reactor\.cc$/i.test(hostname)

function assertReactorUrl(raw) {
  const url = new URL(raw)
  if (!['http:', 'https:'].includes(url.protocol) || !reactorHost(url.hostname)) {
    throw new Error('Only http(s) URLs on Joyreactor/Reactor domains are allowed')
  }
  return url
}

function pageUrl(raw, page) {
  const url = assertReactorUrl(raw)
  url.searchParams.delete('page')
  const segments = url.pathname.split('/').filter(Boolean)
  const pageIndex = segments.findIndex((segment) => /^\d+$/.test(segment))
  const legacyPageIndex = segments.findIndex((segment, index) => segment === 'page' && /^\d+$/.test(segments[index + 1] || ''))

  if (legacyPageIndex !== -1) {
    segments.splice(legacyPageIndex, 2)
    if (page > 1) segments.push(String(page))
  } else if (pageIndex !== -1) {
    if (page <= 1) segments.splice(pageIndex, 1)
    else segments[pageIndex] = String(page)
  } else if (page > 1) {
    segments.push(String(page))
  }

  url.pathname = segments.length ? `/${segments.join('/')}` : '/'
  return url.toString()
}

async function fetchPage(rawUrl) {
  const sourceUrl = assertReactorUrl(rawUrl)
  const host = sourceUrl.hostname.replace(/^www\./i, '').toLowerCase()
  const hostCandidates = [
    sourceUrl.hostname,
    `www.${host}`,
    host === 'joyreactor.cc' ? 'joyreactor.com' : 'joyreactor.cc',
  ].filter((candidate, index, candidates) => candidates.indexOf(candidate) === index)
  let lastResponse = null
  let lastError = null

  for (const hostname of hostCandidates) {
    const url = new URL(sourceUrl)
    url.hostname = hostname
    try {
      const response = await fetchReactorUrl(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          Referer: `https://${hostname}/`,
          'Cache-Control': 'no-cache',
        },
      })
      if (response.status !== 403) return response
      lastResponse = response
      await response.body?.cancel()
    } catch (error) {
      lastError = error
    }
  }

  if (lastResponse) return lastResponse
  throw lastError || new Error('Could not reach JoyReactor')
}

async function fetchReactorUrl(rawUrl, options = {}) {
  let url = assertReactorUrl(rawUrl)
  for (let redirects = 0; ; redirects += 1) {
    const response = await fetch(url, { ...options, redirect: 'manual' })
    const location = response.headers.get('location')
    if (!location || ![301, 302, 303, 307, 308].includes(response.status)) return response
    if (redirects >= 5) throw new Error('Joyreactor redirected too many times')
    url = assertReactorUrl(new URL(location, url).toString())
    await response.body?.cancel()
  }
}

function absoluteUrl(raw, base) {
  try {
    return new URL(raw, base).toString()
  } catch {
    return null
  }
}

function fullPostImageUrl(rawUrl) {
  const url = new URL(rawUrl)
  const fullMarker = '/pics/post/full/'
  if (url.pathname.includes(fullMarker)) return url.toString()

  const postMarker = '/pics/post/'
  const markerIndex = url.pathname.indexOf(postMarker)
  if (markerIndex === -1) return url.toString()

  const beforePost = url.pathname.slice(0, markerIndex + postMarker.length)
  const fileName = url.pathname.slice(markerIndex + postMarker.length)
  if (!fileName || fileName.startsWith('full/') || fileName.startsWith('avatar')) return url.toString()

  url.pathname = `${beforePost}full/${fileName}`
  return url.toString()
}

function imageCandidates(html, base) {
  const found = []
  const nodes = [parse(html)]
  while (nodes.length) {
    const node = nodes.pop()
    if (node.tagName === 'img') {
      const attributes = Object.fromEntries((node.attrs || []).map(({ name, value }) => [name, value]))
      const srcset = attributes.srcset || attributes['data-srcset']
      const srcsetLargest = srcset
        ? srcset.split(',').map((item) => item.trim().split(/\s+/)[0]).filter(Boolean).at(-1)
        : null
      const candidate =
        attributes['data-original'] ||
        attributes['data-src'] ||
        attributes['data-lazy'] ||
        srcsetLargest ||
        attributes.src
      if (candidate) {
        const url = absoluteUrl(candidate, base)
        if (url && !/\.(svg|svgz)(?:$|\?)/i.test(url) && !/(avatar|emoji|icon)/i.test(url)) {
          const imageUrl = new URL(url)
          if (['http:', 'https:'].includes(imageUrl.protocol) && reactorHost(imageUrl.hostname)) {
            found.push(fullPostImageUrl(url))
          }
        }
      }
    }
    const children = node.childNodes || []
    for (let index = children.length - 1; index >= 0; index -= 1) {
      nodes.push(children[index])
    }
  }
  return found
}

async function readBoundedBody(response) {
  const declaredLength = Number(response.headers.get('content-length'))
  if (Number.isFinite(declaredLength) && declaredLength > maxImageBytes) {
    const error = new Error('Image exceeds the 25 MB upload limit')
    error.status = 413
    throw error
  }

  if (!response.body) throw new Error('Image response had no content')
  const reader = response.body.getReader()
  const chunks = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxImageBytes) {
      await reader.cancel()
      const error = new Error('Image exceeds the 25 MB upload limit')
      error.status = 413
      throw error
    }
    chunks.push(Buffer.from(value))
  }
  if (!size) throw new Error('Image response was empty')
  return Buffer.concat(chunks, size)
}

async function fetchReactorImage(rawUrl) {
  const imageUrl = assertReactorUrl(rawUrl)
  const response = await fetchReactorUrl(imageUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BulkImageDownloader/1.0)' },
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error(`Image returned HTTP ${response.status}`)
  const finalUrl = response.url ? new URL(response.url) : imageUrl
  if (!reactorHost(finalUrl.hostname)) throw new Error('Image redirected outside Reactor domains')
  const contentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
  if (!allowedImageTypes.has(contentType)) throw new Error('URL did not return a supported image type')
  const buffer = await readBoundedBody(response)
  return { url: imageUrl.toString(), contentType, buffer }
}

async function readGatewayJson(response) {
  const text = await response.text()
  try {
    return JSON.parse(text)
  } catch (error) {
    console.error('Media gateway returned invalid JSON.', error)
    throw new Error('Media gateway returned an invalid response')
  }
}

async function verifyAdminAuthorization(authorization) {
  const response = await fetch(`${mediaGatewayUrl}/api/auth-check`, {
    headers: { Authorization: authorization },
    signal: AbortSignal.timeout(30000),
  })
  const identity = await readGatewayJson(response)
  if (!response.ok) {
    const error = new Error(identity.error || `Media gateway returned HTTP ${response.status}`)
    error.status = response.status
    throw error
  }
  if (!identity.authorized || !identity.isAdmin) {
    const error = new Error('Studio access is restricted to administrators')
    error.status = 403
    throw error
  }
}

async function deleteImportedAsset(asset, token) {
  const form = new FormData()
  form.set('key', asset.key)
  const response = await fetch(`${mediaGatewayUrl}/api/uploads/delete`, {
    method: 'POST',
    headers: { Authorization: token },
    body: form,
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) {
    console.error(`Could not clean up imported image ${asset.key}. Media gateway returned HTTP ${response.status}.`)
  }
}

app.post('/api/scan', async (req, res) => {
  try {
    const start = Math.max(1, Number(req.body.startPage || 1))
    const end = Math.min(start + 49, Math.max(start, Number(req.body.endPage || start)))
    const baseUrl = assertReactorUrl(req.body.url).toString()
    const images = new Map()

    for (let page = start; page <= end; page += 1) {
      const response = await fetchPage(pageUrl(baseUrl, page))
      if (!response.ok) {
        if (response.status === 403) {
          throw new Error('JoyReactor denied the server-side scan (HTTP 403) on all available hosts. Run the downloader locally from your own network or try again later.')
        }
        throw new Error(`Page ${page} returned HTTP ${response.status}`)
      }
      const finalUrl = response.url ? new URL(response.url) : null
      if (finalUrl && !reactorHost(finalUrl.hostname)) throw new Error('Page redirected outside Reactor domains')
      const html = await response.text()
      for (const imageUrl of imageCandidates(html, response.url || pageUrl(baseUrl, page))) {
        if (!images.has(imageUrl)) images.set(imageUrl, { url: imageUrl, name: pathName(imageUrl) })
      }
      await new Promise((resolve) => setTimeout(resolve, 120))
    }

    res.json({ images: [...images.values()] })
  } catch (error) {
    const message = /fetch failed|ENOTFOUND|EAI_AGAIN/i.test(error.message)
      ? 'Could not reach Joyreactor. Check your internet/DNS or try https://joyreactor.cc/'
      : error.message
    res.status(400).json({ error: message })
  }
})

app.get('/api/preview', async (req, res) => {
  try {
    const { contentType, buffer } = await fetchReactorImage(previewImageUrl(req.query.url))
    res.set({
      'Cache-Control': 'private, max-age=300',
      'Content-Disposition': 'inline',
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
    })
    res.send(buffer)
  } catch (error) {
    res.status(error.status || 400).json({ error: error.message || 'Could not load this image preview' })
  }
})

app.post('/api/import', async (req, res) => {
  const authorization = req.get('Authorization') || ''
  if (!/^Bearer \S+$/i.test(authorization)) {
    return res.status(401).json({ error: 'Google admin sign-in is required to import images' })
  }

  const { albumId, urls } = req.body || {}
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(String(albumId || ''))) {
    return res.status(400).json({ error: 'Invalid album identifier' })
  }
  if (!Array.isArray(urls) || urls.length === 0) {
    return res.status(400).json({ error: 'Choose images to add to an album' })
  }
  if (urls.length > maxImportImages) {
    return res.status(413).json({ error: `Import up to ${maxImportImages} images at a time` })
  }

  const imported = []
  try {
    await verifyAdminAuthorization(authorization)
    for (const rawUrl of urls) {
      const { url, contentType, buffer } = await fetchReactorImage(rawUrl)
      const form = new FormData()
      form.set('albumId', albumId)
      form.set('file', new Blob([buffer], { type: contentType }), pathName(url))
      const uploadResponse = await fetch(`${mediaGatewayUrl}/api/uploads`, {
        method: 'POST',
        headers: { Authorization: authorization },
        body: form,
        signal: AbortSignal.timeout(30000),
      })
      const uploadResult = await readGatewayJson(uploadResponse)
      if (!uploadResponse.ok) {
        const error = new Error(uploadResult.error || `Media gateway returned HTTP ${uploadResponse.status}`)
        error.status = uploadResponse.status
        throw error
      }
      imported.push({
        ...uploadResult,
        sourceUrl: url,
        name: pathName(url),
      })
    }
    res.status(201).json({ assets: imported })
  } catch (error) {
    await Promise.all(imported.map((asset) => deleteImportedAsset(asset, authorization).catch((cleanupError) => {
      console.error(`Could not clean up imported image ${asset.key}.`, cleanupError)
    })))
    res.status(error.status || 502).json({ error: error.message || 'Could not import the selected images' })
  }
})

function pathName(raw) {
  try {
    const url = new URL(raw)
    return decodeURIComponent(path.basename(url.pathname)) || 'image'
  } catch {
    return 'image'
  }
}

function previewImageUrl(rawUrl) {
  const url = assertReactorUrl(rawUrl)
  url.pathname = url.pathname.replace('/pics/post/full/', '/pics/post/')
  return url
}

app.post('/api/download', async (req, res) => {
  try {
    const urls = Array.isArray(req.body.urls) ? req.body.urls.slice(0, 500) : []
    if (!urls.length) return res.status(400).json({ error: 'No image URLs supplied' })

    res.setHeader('Content-Type', 'application/zip')
    res.setHeader('Content-Disposition', 'attachment; filename="joyreactor-images.zip"')
    const zip = new ZipFile()
    zip.outputStream.on('error', (error) => res.destroy(error))
    zip.outputStream.pipe(res)

    for (let index = 0; index < urls.length; index += 1) {
      try {
        const url = assertReactorUrl(urls[index]).toString()
        const response = await fetchReactorUrl(url, {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BulkImageDownloader/1.0)' },
        })
        if (!response.ok) continue
        const buffer = Buffer.from(await response.arrayBuffer())
        const contentType = response.headers.get('content-type') || ''
        if (!contentType.startsWith('image/') && buffer.length > 1000000) continue
        const originalName = pathName(url)
        const extensionMatch = originalName.match(/\.[a-z0-9]{2,5}$/i)
        const extension = extensionMatch ? extensionMatch[0] : '.jpg'
        zip.addBuffer(buffer, `${String(index + 1).padStart(4, '0')}-${originalName || `image${extension}`}`)
      } catch {
        // Skip individual blocked or missing images.
      }
    }
    zip.end()
  } catch (error) {
    res.status(400).json({ error: error.message })
  }
})

app.use('/api', (_, res) => {
  res.status(404).json({ error: 'Downloader API endpoint not found' })
})

if (process.env.NODE_ENV === 'production') {
  const staticDirectory = path.resolve(root, process.env.SITE_DIST_DIR || 'dist')
  app.use(express.static(staticDirectory))
  app.use((_, res) => res.sendFile(path.join(staticDirectory, 'index.html')))
}

app.listen(port, () => console.log(`Downloader server listening on http://localhost:${port}`))
