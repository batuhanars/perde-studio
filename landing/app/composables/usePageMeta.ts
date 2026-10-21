// Sayfa basina baslik, aciklama, canonical ve OG meta'si.
export function usePageMeta(title: string, description: string, path: string) {
  const base = useRuntimeConfig().public.siteUrl
  const url = base + path
  useHead({ title, link: [{ rel: 'canonical', href: url }] })
  useSeoMeta({
    description,
    ogTitle: title,
    ogDescription: description,
    ogType: 'website',
    ogLocale: 'tr_TR',
    ogUrl: url,
    ogImage: base + '/og.png',
    twitterCard: 'summary_large_image',
  })
}
