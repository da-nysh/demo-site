// Mock data for the site — replace with real API calls

export const mockPhotos = Array.from({ length: 24 }, (_, i) => ({
  id: i + 1,
  title: `Gallery Title ${i + 1}`,
  image: `https://picsum.photos/seed/photo${i + 1}/400/600`,
  link: `/album/${i + 1}`,
  views: `${Math.floor(Math.random() * 500 + 50)}K views`,
  added: `${Math.floor(Math.random() * 7 + 1)}d ago`,
  duration: `${Math.floor(Math.random() * 40 + 10)} pics`,
  tags: ['amateur', 'blonde', 'big tits']
}))

export const mockCategories = [
  { id: 1, name: 'Anal', slug: 'anal', image: 'https://picsum.photos/seed/cat1/300/450', count: '12.4K' },
  { id: 2, name: 'Asian', slug: 'asian', image: 'https://picsum.photos/seed/cat2/300/450', count: '8.2K' },
  { id: 3, name: 'BBW', slug: 'bbw', image: 'https://picsum.photos/seed/cat3/300/450', count: '5.1K' },
  { id: 4, name: 'Big Ass', slug: 'big-ass', image: 'https://picsum.photos/seed/cat4/300/450', count: '18.6K' },
  { id: 5, name: 'Big Tits', slug: 'big-tits', image: 'https://picsum.photos/seed/cat5/300/450', count: '22.3K' },
  { id: 6, name: 'Blonde', slug: 'blonde', image: 'https://picsum.photos/seed/cat6/300/450', count: '14.5K' },
  { id: 7, name: 'Brunette', slug: 'brunette', image: 'https://picsum.photos/seed/cat7/300/450', count: '11.9K' },
  { id: 8, name: 'Creampie', slug: 'creampie', image: 'https://picsum.photos/seed/cat8/300/450', count: '7.4K' },
  { id: 9, name: 'Curvy', slug: 'curvy', image: 'https://picsum.photos/seed/cat9/300/450', count: '6.8K' },
  { id: 10, name: 'Ebony', slug: 'ebony', image: 'https://picsum.photos/seed/cat10/300/450', count: '9.2K' },
  { id: 11, name: 'Gangbang', slug: 'gangbang', image: 'https://picsum.photos/seed/cat11/300/450', count: '4.1K' },
  { id: 12, name: 'Hardcore', slug: 'hardcore', image: 'https://picsum.photos/seed/cat12/300/450', count: '31.2K' },
  { id: 13, name: 'Latina', slug: 'latina', image: 'https://picsum.photos/seed/cat13/300/450', count: '10.3K' },
  { id: 14, name: 'Lesbian', slug: 'lesbian', image: 'https://picsum.photos/seed/cat14/300/450', count: '13.7K' },
  { id: 15, name: 'MILF', slug: 'milf', image: 'https://picsum.photos/seed/cat15/300/450', count: '20.1K' },
  { id: 16, name: 'Redhead', slug: 'redhead', image: 'https://picsum.photos/seed/cat16/300/450', count: '5.6K' },
  { id: 17, name: 'Teen', slug: 'teen', image: 'https://picsum.photos/seed/cat17/300/450', count: '17.4K' },
  { id: 18, name: 'Threesome', slug: 'threesome', image: 'https://picsum.photos/seed/cat18/300/450', count: '8.9K' },
]

export const mockChannels = Array.from({ length: 24 }, (_, i) => ({
  id: i + 1,
  name: `Channel ${i + 1}`,
  slug: `channel-${i + 1}`,
  image: `https://picsum.photos/seed/chan${i + 1}/300/200`,
  views: `${Math.floor(Math.random() * 100 + 10)}M views`,
  galleries: `${Math.floor(Math.random() * 2000 + 200)} galleries`
}))

export const mockModels = Array.from({ length: 48 }, (_, i) => ({
  id: i + 1,
  name: `Model Name ${i + 1}`,
  slug: `model-${i + 1}`,
  image: `https://picsum.photos/seed/model${i + 1}/300/400`,
  galleries: Math.floor(Math.random() * 500 + 50)
}))

const albumImageSizes = [
  [400, 600], [400, 300], [400, 520], [600, 400],
  [400, 600], [400, 300], [400, 540], [600, 400],
]

export const mockAlbumImages = Array.from({ length: 16 }, (_, i) => {
  const [width, height] = albumImageSizes[i % albumImageSizes.length]
  return {
    id: i + 1,
    url: `https://picsum.photos/seed/album${i + 1}/${width * 2}/${height * 2}`,
    thumb: `https://picsum.photos/seed/album${i + 1}/${width}/${height}`,
  }
})

export const mockModelProfile = {
  id: 1,
  name: 'Sheena Shaw',
  slug: 'sheena-shaw',
  image: 'https://picsum.photos/seed/sheena/300/400',
  birthDate: '1985-09-30',
  height: '153 cm',
  weight: '43 kg',
  measurements: '30B-24-34',
  breastType: 'Natural Tits',
  ethnicity: 'White',
  hairColor: 'Blonde',
  tattoos: 'Yes',
  galleries: 472,
  description: 'Sheena Shaw stands out as an American adult model with her petite 5\'0" frame and 30B-24-34 measurements that highlight her natural tits and inked skin.',
  galleries_list: Array.from({ length: 24 }, (_, i) => ({
    id: i + 1,
    title: `Sheena Shaw Gallery ${i + 1}`,
    image: `https://picsum.photos/seed/sheena${i + 1}/400/300`,
    link: `/album/${i + 100}`,
    views: `${Math.floor(Math.random() * 100 + 10)}K`,
    added: `${Math.floor(Math.random() * 30 + 1)}d ago`
  }))
}
