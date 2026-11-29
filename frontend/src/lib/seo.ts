import { useEffect } from 'react'

const SITE_URL = 'https://tezis-studio.vercel.app'
const OG_IMAGE = `${SITE_URL}/og-image.png`

function upsertMeta(attribute: 'name' | 'property', key: string, content: string): void {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attribute, key)
    document.head.appendChild(tag)
  }
  tag.content = content
}

export function useSeo({
  title,
  description,
  path,
}: {
  title: string
  description: string
  path: string
}): void {
  useEffect(() => {
    const url = `${SITE_URL}${path}`
    document.title = title
    upsertMeta('name', 'description', description)
    upsertMeta('property', 'og:title', title)
    upsertMeta('property', 'og:description', description)
    upsertMeta('property', 'og:type', 'website')
    upsertMeta('property', 'og:url', url)
    upsertMeta('property', 'og:image', OG_IMAGE)
    upsertMeta('property', 'og:site_name', 'Тезис')
    upsertMeta('name', 'twitter:card', 'summary_large_image')
    upsertMeta('name', 'twitter:title', title)
    upsertMeta('name', 'twitter:description', description)
    upsertMeta('name', 'twitter:image', OG_IMAGE)

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.appendChild(canonical)
    }
    canonical.href = url

    let structured = document.head.querySelector<HTMLScriptElement>('#tezis-structured-data')
    if (!structured) {
      structured = document.createElement('script')
      structured.id = 'tezis-structured-data'
      structured.type = 'application/ld+json'
      document.head.appendChild(structured)
    }
    structured.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Тезис',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Telegram, Web',
      description,
      url,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'RUB' },
    })
  }, [title, description, path])
}
