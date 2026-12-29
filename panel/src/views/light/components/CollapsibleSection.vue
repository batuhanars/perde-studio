<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next'
import type { SectionId } from '@/composables/useCollapsedSections'

/** Başlığına dokununca açılıp kapanan bölüm; sayı kapalıyken de görünür. */
const props = defineProps<{
  id: SectionId
  title: string
  count?: number
  /** İçinde ilgilenilecek satır var: sayı uyarı renginde. */
  urgent?: boolean
}>()
const { isOpen, toggle } = useCollapsedSections()
const open = computed(() => isOpen(props.id))
</script>

<template>
  <section>
    <h2>
      <button
        type="button"
        class="focus-visible:ring-ring flex min-h-11 w-full items-center gap-2 rounded-lg text-left outline-none focus-visible:ring-3"
        :aria-expanded="open"
        @click="toggle(id)"
      >
        <span class="text-foreground min-w-0 text-[1.0625rem] font-bold break-words">
          {{ title }}
        </span>
        <span
          v-if="count"
          class="min-w-6 shrink-0 rounded-full px-1.5 py-0.5 text-center text-sm font-bold tabular-nums"
          :class="
            urgent ? 'bg-alert-warning-bg text-alert-warning' : 'bg-accent text-accent-foreground'
          "
        >
          {{ count }}
        </span>
        <ChevronDown
          class="text-muted-foreground ml-auto size-5 shrink-0 transition-transform"
          :class="open && 'rotate-180'"
          aria-hidden="true"
        />
      </button>
    </h2>
    <div v-if="open" class="pt-1">
      <slot />
    </div>
  </section>
</template>
