import type { RouteLocationRaw } from 'vue-router'

/** Başlıktaki geri: geçmiş varsa bir geri (listenin araması durur), yoksa (paylaşılan bağlantı) verilen adres. */
export function useGoBack() {
  const router = useRouter()
  return (fallback: RouteLocationRaw): void => {
    if (typeof router.options.history.state.back === 'string') router.back()
    else void router.replace(fallback)
  }
}
