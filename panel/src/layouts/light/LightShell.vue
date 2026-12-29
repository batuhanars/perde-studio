<script setup lang="ts">
import { ChevronLeft } from 'lucide-vue-next'
import LightTabBar from './LightTabBar.vue'

/** Telefondaki sade yerleşim: içerik + altta beş sekme. Canlı sinyal `DashboardLayout`ta bir kez kurulur. */
const route = useRoute()
const { appOnly } = usePanelView()
const { t } = useI18n()
const goBack = useGoBack()
useOverlayBack()
usePendingMeasureSender()

const main = ref<HTMLElement | null>(null)
watch(
  () => route.path,
  () => main.value?.scrollTo(0, 0),
)

// Güvenli alan (`env(safe-area-inset-*)`) yalnız `viewport-fit=cover` ile dolar; yalnız sade görünümde açılır.
let viewportBefore: string | null = null
const viewport = () => document.querySelector<HTMLMetaElement>('meta[name="viewport"]')
onMounted(() => {
  document.documentElement.classList.add('panel-light')
  viewportBefore = viewport()?.content ?? null
  if (viewportBefore) viewport()!.content = `${viewportBefore}, viewport-fit=cover`
})
onBeforeUnmount(() => {
  document.documentElement.classList.remove('panel-light')
  if (viewportBefore) viewport()!.content = viewportBefore
})
</script>

<template>
  <div
    class="bg-background flex h-dvh flex-col overflow-hidden pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
  >
    <header
      v-if="route.meta.light === 'wrapped'"
      class="flex min-h-14 shrink-0 items-center gap-1 border-b px-2"
    >
      <Button
        variant="ghost"
        size="icon"
        class="size-11"
        :aria-label="t('light.back')"
        @click="goBack({ name: 'home' })"
      >
        <ChevronLeft class="size-6" aria-hidden="true" />
      </Button>
      <p class="min-w-0 flex-1 truncate font-semibold">
        {{ route.meta.titleKey ? t(route.meta.titleKey) : '' }}
      </p>
    </header>

    <main ref="main" class="relative min-h-0 flex-1 overflow-y-auto">
      <div v-if="route.meta.light === 'wrapped'" data-light-wrapped class="p-4">
        <RouterView />
      </div>
      <RouterView v-else />
    </main>

    <LightTabBar v-if="route.meta.light !== 'bare' && !appOnly" />
  </div>
</template>
