<script setup lang="ts">
import { useAdminLiveSignals, useLiveSignals } from '@/composables/useLiveSignals'

const mobileOpen = ref(false)
const route = useRoute()

// Canlı izleme (Web canlı B1): oturum açık yerleşimde bir kez kurulur.
useLiveSignals()
useAdminLiveSignals()

watch(
  () => route.fullPath,
  () => {
    mobileOpen.value = false
  },
)
</script>

<template>
  <!-- Tam ekran sayfa (ölçü düzenleyicisi): kenar çubuğu ve üst çubuk yok, ekranın tamamı sayfanındır. -->
  <div v-if="route.meta.fullscreen" class="bg-background h-screen overflow-hidden">
    <RouterView />
  </div>

  <div v-else class="bg-background flex h-screen overflow-hidden">
    <AppSidebar class="hidden flex-shrink-0 lg:flex" />

    <div class="flex min-w-0 flex-1 flex-col overflow-hidden">
      <AppHeader @open-mobile-menu="mobileOpen = true" />
      <main class="relative flex-1 overflow-y-auto p-6">
        <!-- Sayfa içerik genişliğinin tek kaynağı: sayfalar kendi max-w sınırını yazmaz
             (okuma sayfaları hariç). Sınır yalnız çok geniş ekranda devreye girer. -->
        <div class="mx-auto w-full max-w-[120rem]">
          <RouterView />
        </div>
      </main>
    </div>
  </div>

  <Sheet v-model:open="mobileOpen">
    <SheetContent
      side="left"
      class="bg-sidebar w-60 gap-0 p-0"
      close-class="text-sidebar-muted hover:text-sidebar-foreground top-7 right-4 opacity-100"
    >
      <SheetTitle class="sr-only">{{ $t('layout.sidebar') }}</SheetTitle>
      <AppSidebar variant="drawer" />
    </SheetContent>
  </Sheet>
</template>
