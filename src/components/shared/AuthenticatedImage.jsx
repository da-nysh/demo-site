import { useEffect, useState } from 'react'
import { useGoogleAuth } from '../../contexts/GoogleAuthContext'
import { fetchMediaAsset, PUBLIC_MEDIA_GATEWAY_URL } from '../../services/media'

// Keep authenticated object URLs around for the lifetime of the page. The
// Cache API below also survives navigation and reloads, so returning to a
// gallery does not download its thumbnails again.
const imageCache = new Map()

function isGatewayImage(source) {
  if (!source) return false
  try {
    const url = new URL(source, PUBLIC_MEDIA_GATEWAY_URL)
    return url.origin === PUBLIC_MEDIA_GATEWAY_URL && url.pathname.startsWith('/media/')
  } catch {
    return false
  }
}

function isVideoSource(source) {
  return /\.(mp4|ogv|webm)(?:$|[?#])/i.test(source || '')
}

export default function AuthenticatedImage({ src, controls, muted, ...props }) {
  const { token } = useGoogleAuth()
  const [loadedImage, setLoadedImage] = useState({ src: '', token: null, objectUrl: '' })
  const isProtectedImage = isGatewayImage(src)

  useEffect(() => {
    if (!isProtectedImage || !token) return undefined

    const cacheKey = `${token}:${src}`
    let request = imageCache.get(cacheKey)

    if (!request) {
      request = fetchMediaAsset(src, token)
        .then((blob) => ({ objectUrl: URL.createObjectURL(blob), isVideo: blob.type.startsWith('video/') }))
        .catch((error) => {
          imageCache.delete(cacheKey)
          throw error
        })
      imageCache.set(cacheKey, request)
    }

    request
      .then(({ objectUrl, isVideo }) => {
        setLoadedImage({ src, token, objectUrl, isVideo })
      })
      .catch((error) => {
        if (error.name !== 'AbortError') console.error(`Could not load protected image ${src}.`, error)
      })
    return undefined
  }, [isProtectedImage, src, token])

  const resolvedSource = isProtectedImage
    ? loadedImage.src === src && loadedImage.token === token ? loadedImage.objectUrl : ''
    : src || ''
  const isReady = Boolean(resolvedSource)
  const isVideo = loadedImage.src === src && loadedImage.token === token
    ? loadedImage.isVideo
    : isVideoSource(src)
  const imageProps = isProtectedImage && !isReady
    ? { ...props, alt: '', 'aria-hidden': true, 'data-image-loading': 'true' }
    : props

  if (isVideo) {
    const videoProps = { ...imageProps }
    delete videoProps.alt
    return <video {...videoProps} src={resolvedSource || undefined} muted={muted ?? !controls} playsInline loop preload="metadata" controls={controls ?? false} />
  }
  return <img {...imageProps} src={resolvedSource || undefined} decoding="async" />
}
