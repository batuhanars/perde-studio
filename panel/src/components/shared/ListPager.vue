<script setup lang="ts">
/** Liste altı sayfa düğmeleri; tek sayfada hiç çizilmez. Sayfa değişince `data-paged-list` taşıyan listenin başına çıkar. */
defineProps<{ pageCount: number }>()
const page = defineModel<number>('page', { required: true })
const root = ref<HTMLElement | null>(null)

async function go(next: number): Promise<void> {
  const list = root.value?.closest('[data-paged-list]')
  page.value = next
  await nextTick()
  list?.scrollIntoView({ block: 'start' })
}
</script>

<template>
  <div v-if="pageCount > 1" ref="root" class="flex items-center justify-end gap-3 text-sm">
    <span class="text-muted-foreground" aria-live="polite">
      {{ $t('pager.page', { page: page + 1, count: pageCount }) }}
    </span>
    <Button variant="outline" size="sm" :disabled="page === 0" @click="go(page - 1)">
      {{ $t('pager.prev') }}
    </Button>
    <Button variant="outline" size="sm" :disabled="page >= pageCount - 1" @click="go(page + 1)">
      {{ $t('pager.next') }}
    </Button>
  </div>
</template>
