import 'vue-router'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    /** Yalnız sistem yöneticisi (arayüz kolaylığı; sunucu ayrıca denetler). */
    requiresAdmin?: boolean
    layout?: 'auth' | 'dashboard'
    titleKey?: string
    /** Sol menüde bu adlı öğe etkin görünür (alt sayfalar için). */
    navName?: string
  }
}
