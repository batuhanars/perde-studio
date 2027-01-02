import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'

// Derleme damgası ("2026.12.24+0915"): hata kayıtlarında panel sürümü.
const built = new Date().toISOString()
const appVersion = `${built.slice(0, 10).replaceAll('-', '.')}+${built.slice(11, 16).replace(':', '')}`

// Yayınlanan her dosyanın başında kalır; küçültmeden sonra eklenir.
const copyright =
  '/*! Perde Studio | Copyright (c) 2026 Batuhan Arslan. Tüm hakları saklıdır. | https://perdestudio.com.tr */'

// https://vite.dev/config/
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  build: { rolldownOptions: { output: { postBanner: copyright } } },
  plugins: [
    vue(),
    tailwindcss(),
    AutoImport({
      imports: [
        'vue',
        'vue-router',
        'pinia',
        '@vueuse/core',
        {
          'vue-i18n': ['useI18n'],
        },
      ],
      dts: 'src/auto-imports.d.ts',
      // 'append' (varsayılan) silinen dosyaların adını tutar; tip denetimi kalan çağrıyı göremez.
      dtsMode: 'overwrite',
      dirs: ['src/composables', 'src/stores'],
      vueTemplate: true,
    }),
    Components({
      dts: 'src/components.d.ts',
      dirs: ['src/components'],
      // shadcn-vue primitives auto-resolve from src/components/ui
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@shared': fileURLToPath(new URL('../shared', import.meta.url)),
    },
  },
  server: {
    // Kökteki ortak kod (`shared/`, Web S1) panel kökünün dışında.
    fs: { allow: ['..'] },
  },
})
