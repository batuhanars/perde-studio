/*! Perde Studio | Copyright (c) 2026 Batuhan Arslan. Tüm hakları saklıdır. | https://perdestudio.com.tr */
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VueQueryPlugin } from '@tanstack/vue-query'
import './style.css'
import 'vue-sonner/style.css'
import App from './App.vue'
import router from './router'
import { i18n } from './lib/i18n'
import { queryClient } from './lib/query-client'
import { installChunkRecovery } from './lib/chunkRecovery'
import { api } from './lib/api'
import { sendClientInfo } from './lib/clientInfo'
import { listenInstallPrompt } from './lib/installPrompt'
import { installErrorReporting } from './lib/errorReport'
import { registerGuards } from './router/guards'
import { useAuthStore } from './stores/auth'

listenInstallPrompt()
sendClientInfo()

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)

// Router kurulmadan önce oturumu yükle: app.use(router) ilk navigasyonu başlatır,
// guard oturumsuz görürse yenilemede kullanıcıyı Giriş'e atar.
const authStore = useAuthStore()
installErrorReporting(app, router, () => authStore.isAuthenticated)
await authStore.restoreSession()

app.use(router)
app.use(VueQueryPlugin, { queryClient })
app.use(i18n)

registerGuards(router)
installChunkRecovery(router)

// Sunucu oturumu reddedince (iptal edilmiş yenileme anahtarı) ya da çıkışta Giriş'e dön.
api.auth.onSignedOut(() => {
  authStore.reset()
  if (router.currentRoute.value.meta.requiresAuth) void router.push({ name: 'login' })
})

app.mount('#app')

// İlk sayfa hazır olunca (ya da açılamayınca) index.html'deki bekleme ekranı kalkar.
const hideSplash = () => document.getElementById('splash')?.remove()
router.isReady().then(hideSplash, hideSplash)
