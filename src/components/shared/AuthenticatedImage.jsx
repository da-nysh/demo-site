import { useEffect, useState } from 'react'
import { useGoogleAuth } from '../../contexts/GoogleAuthContext'
import { fetchMediaImage, PUBLIC_MEDIA_GATEWAY_URL } from '../../services/media'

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

    const controller = new AbortController()
    let objectUrl = ''
    fetchMediaImage(src, token, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(blob)
        setLoadedImage({ src, token, objectUrl })
      })
      .catch((error) => {
        if (error.name !== 'AbortError') console.error(`Could not load protected image ${src}.`, error)
      })
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [isProtectedImage, src, token])

  const resolvedSource = isProtectedImage
    ? loadedImage.src === src && loadedImage.token === token ? loadedImage.objectUrl : ''
    : src || ''
  return <img {...props} src={resolvedSource || undefined} />
}
