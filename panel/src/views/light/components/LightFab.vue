<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import type { Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

/**
 * Sağ alttaki ekleme düğmesi: basınca üstünde küçük düğmeler belirir. `role="menu"` + `data-state`: telefonun geri
 * tuşu önce bunu kapatır (`useOverlayBack` en üst pencereye Esc yollar).
 */
type FabAction = { key: string; label: string; icon: Component; to?: RouteLocationRaw }
defineProps<{ actions: FabAction[] }>()
const emit = defineEmits<{ select: [key: string] }>()
const router = useRouter()
const open = ref(false)

useEventListener(document, 'keydown', (event) => {
  if (event.key === 'Escape') open.value = false
})

function choose(action: FabAction): void {
  // Sayfaya giderken menü açık bırakılır: önce kapanırsa `useOverlayBack` geri dönüp gezişi iptal eder.
  if (action.to) return void router.push(action.to)
  open.value = false
  emit('select', action.key)
}
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-30 bg-black/40"
    aria-hidden="true"
    @click="open = false"
  />
  <div
    class="fixed right-[calc(1rem+env(safe-area-inset-right))] bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-end gap-3"
  >
    <div v-if="open" role="menu" data-state="open" class="flex flex-col items-end gap-3">
      <button
        v-for="action in actions"
        :key="action.key"
        type="button"
        role="menuitem"
        class="bg-card text-foreground focus-visible:ring-ring animate-in fade-in slide-in-from-bottom-2 flex h-11 items-center gap-2 rounded-full border px-4 font-bold shadow-lg outline-none focus-visible:ring-3"
        @click="choose(action)"
      >
        <component :is="action.icon" class="text-primary size-5" aria-hidden="true" />
        {{ action.label }}
      </button>
    </div>
    <button
      type="button"
      class="bg-primary text-primary-foreground focus-visible:ring-ring flex size-14 items-center justify-center rounded-full shadow-lg outline-none focus-visible:ring-3"
      :aria-label="$t(open ? 'light.fab.close' : 'light.fab.add')"
      :aria-expanded="open"
      @click="open = !open"
    >
      <Plus class="size-7 transition-transform" :class="open && 'rotate-45'" aria-hidden="true" />
    </button>
  </div>
</template>
