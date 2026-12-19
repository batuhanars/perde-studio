import 'vue-router'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    /** Yalnız sistem yöneticisi (arayüz kolaylığı; sunucu ayrıca denetler). */
    requiresAdmin?: boolean
    /** Firma modülü rotası: firmasız yönetici `/admin/payments`'a yönlenir. */
    companyOnly?: boolean
    layout?: 'auth' | 'dashboard'
    titleKey?: string
    /** Sol menüde bu adlı öğe etkin görünür (alt sayfalar için). */
    navName?: string
    /** Tam ekran sayfa: kenar çubuğu ve üst çubuk gizlenir (ölçü düzenleyicisi). */
    fullscreen?: boolean
  }
}
