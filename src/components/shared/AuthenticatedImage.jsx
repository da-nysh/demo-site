import { useEffect, useState } from 'react'
import { useGoogleAuth } from '../../contexts/GoogleAuthContext'
import { fetchMediaImage, PUBLIC_MEDIA_GATEWAY_URL } from '../../services/media'

// Keep authenticated object URLs around for the lifetime of the page. Without
// this, navigating back to a gallery downloads every thumbnail again.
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

export default function AuthenticatedImage({ src, ...props }) {
  const { token } = useGoogleAuth()
  const [loadedImage, setLoadedImage] = useState({ src: '', token: null, objectUrl: '' })
  const isProtectedImage = isGatewayImage(src)

  useEffect(() => {
    if (!isProtectedImage || !token) return undefined

    const cacheKey = `${token}:${src}`
    let request = imageCache.get(cacheKey)

    if (!request) {
      request = fetchMediaImage(src, token)
        .then((blob) => URL.createObjectURL(blob))
        .catch((error) => {
          imageCache.delete(cacheKey)
          throw error
        })
      imageCache.set(cacheKey, request)
    }

    request
      .then((objectUrl) => {
        setLoadedImage({ src, token, objectUrl })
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
  const imageProps = isProtectedImage && !isReady
    ? { ...props, alt: '', 'aria-hidden': true, 'data-image-loading': 'true' }
    : props

  return <img {...imageProps} src={resolvedSource || undefined} />
}
