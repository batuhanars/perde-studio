// Perde Studio tanitim sitesi: Nuxt 4 statik uretim (nuxt generate). Calisan sunucu yok.
import { site } from './site.config.mjs'

export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  ssr: true,
  devtools: { enabled: false },
  telemetry: false,
  devServer: { port: 3040 },
  features: { noScripts: true }, // JS gerekmez; sayfa saf statik HTML
  nitro: {
    prerender: {
      routes: ['/', '/gizlilik/', '/kvkk/', '/kullanim-kosullari/', '/account-deletion/'],
      autoSubfolderIndex: true,
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'tr' },
      meta: [
        { name: 'author', content: 'Batuhan Arslan' },
        { name: 'copyright', content: '© 2026 Batuhan Arslan. Tüm hakları saklıdır.' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#16304E' },
      ],
      link: [
        { rel: 'icon', type: 'image/png', href: '/favicon.png' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },
  runtimeConfig: { public: { siteUrl: site.url } },
  css: [
    '@fontsource/barlow/latin-400.css',
    '@fontsource/barlow/latin-ext-400.css',
    '@fontsource/barlow/latin-500.css',
    '@fontsource/barlow/latin-ext-500.css',
    '@fontsource/barlow/latin-600.css',
    '@fontsource/barlow/latin-ext-600.css',
    '@fontsource/barlow-semi-condensed/latin-600.css',
    '@fontsource/barlow-semi-condensed/latin-ext-600.css',
    '@fontsource/barlow-semi-condensed/latin-700.css',
    '@fontsource/barlow-semi-condensed/latin-ext-700.css',
    '~/assets/css/theme.css',
    '~/assets/css/main.css',
  ],
})
