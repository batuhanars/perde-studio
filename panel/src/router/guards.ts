import type { Router } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { usePanelView } from '@/composables/usePanelView'
import { lightShell } from '@/layouts/light/lightShell'

export function registerGuards(router: Router): void {
  router.beforeEach((to) => {
    const auth = useAuthStore()
    const requiresAuth = to.matched.some((r) => r.meta.requiresAuth)

    if (requiresAuth && !auth.isAuthenticated) {
      return { name: 'login' }
    }

    // Arayüz kolaylığı: asıl koruma sunucuda (`admin_*` RPC'leri PY403 verir).
    if (to.matched.some((r) => r.meta.requiresAdmin) && !auth.isSystemAdmin) {
      return { name: 'home' }
    }

    // Firmasız yönetici firma rotalarına (Ana sayfa, Paketler, Ödemeler) değil yönetici Genel Bakış'ına gider.
    if (auth.isCompanylessAdmin && to.matched.some((r) => r.meta.companyOnly)) {
      return { name: 'admin-home' }
    }

    if ((to.name === 'login' || to.name === 'signup') && auth.isAuthenticated) {
      return { name: 'home' }
    }
  })

  // Seçili görünümün parçaları geçişten önce iner (tembel rota bileşeniyle aynı davranış).
  router.beforeResolve(async (to) => {
    const { isLight } = usePanelView()
    const view = isLight.value ? 'light' : 'full'
    const parts: Promise<unknown>[] = []
    for (const record of to.matched) {
      if (record.meta.views) parts.push(record.meta.views[view].load())
      if (isLight.value && record.meta.light) parts.push(lightShell.load())
    }
    await Promise.all(parts)
  })
}
