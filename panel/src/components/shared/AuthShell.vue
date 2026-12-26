<script setup lang="ts">
import { Sun, Moon } from 'lucide-vue-next'

defineProps<{
  title: string
  subtitle?: string
}>()

const { isDark, toggle: toggleTheme } = useTheme()
const { t } = useI18n()
</script>

<template>
  <div class="bg-background flex min-h-screen">
    <!-- Sol panel: marka (lg ve üzeri) -->
    <div
      class="bg-sidebar relative hidden flex-1 flex-col justify-between overflow-hidden p-10 lg:flex"
    >
      <div
        class="pointer-events-none absolute inset-0"
        style="
          background-image: radial-gradient(
            circle,
            rgba(255, 255, 255, 0.055) 1.5px,
            transparent 1.5px
          );
          background-size: 28px 28px;
        "
      ></div>

      <div class="relative flex items-center gap-3">
        <img
          src="/logo-badge.png"
          alt="Perde Studio"
          width="108"
          height="108"
          class="size-27 shrink-0"
        />
        <img
          src="/wordmark.png"
          alt=""
          width="158"
          height="60"
          class="h-[60px] w-auto brightness-0 invert"
        />
      </div>

      <p class="relative max-w-sm text-lg leading-relaxed text-white/80">
        {{ $t('auth.login.tagline') }}
      </p>
    </div>

    <!-- Sağ panel: form -->
    <div class="bg-background relative flex flex-1 flex-col items-center justify-center px-6 py-12">
      <div class="absolute top-4 right-4">
        <button
          class="border-border text-muted-foreground hover:bg-accent flex size-9 items-center justify-center rounded-lg border transition-colors"
          :data-tip="t('theme.toggle')"
          :aria-label="t('theme.toggle')"
          @click="toggleTheme"
        >
          <Sun v-if="isDark" class="size-4" />
          <Moon v-else class="size-4" />
        </button>
      </div>

      <div class="w-full max-w-sm space-y-7">
        <div class="space-y-2 text-center">
          <img
            src="/logo-badge.png"
            alt="Perde Studio"
            width="64"
            height="64"
            class="mx-auto mb-5 size-16 lg:hidden"
          />
          <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ title }}</h1>
          <p v-if="subtitle" class="text-muted-foreground text-sm">{{ subtitle }}</p>
        </div>

        <slot />
      </div>
    </div>
  </div>
</template>
