<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { ArrowLeft } from 'lucide-vue-next'

/**
 * Detaydan listeye dönüş. Hedefte sorgu yoksa ve listeden gelindiyse listenin son hâline (süzgeç, sayfa, arama)
 * döner; aksi hâlde verilen adrese gider.
 */
const props = defineProps<{ to: RouteLocationRaw }>()
const router = useRouter()

const target = computed<RouteLocationRaw>(() => {
  const list = router.resolve(props.to)
  const previous = router.options.history.state.back
  const cameFromList = typeof previous === 'string' && router.resolve(previous).path === list.path
  return cameFromList && Object.keys(list.query).length === 0 ? previous : props.to
})
</script>

<template>
  <RouterLink
    :to="target"
    class="touch-extend group text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex max-w-full items-center gap-2 rounded-lg text-sm transition-colors outline-none focus-visible:ring-3"
  >
    <ArrowLeft
      class="size-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-1 motion-reduce:transition-none"
      aria-hidden="true"
    />
    <span class="min-w-0 truncate group-hover:underline group-hover:underline-offset-4">
      <slot />
    </span>
  </RouterLink>
</template>
