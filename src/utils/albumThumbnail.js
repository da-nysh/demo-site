export function getRandomAlbumThumbnail(album) {
  const images = Array.isArray(album?.images) ? album.images.filter(Boolean) : []
  if (!images.length) return album?.cover || ''

  const image = images[Math.floor(Math.random() * images.length)]
  return typeof image === 'string' ? image : image.thumb || image.url || album.cover || ''
}
