<script setup lang="ts">
import NotificationsPanel from './NotificationsPanel.vue'

/** Bildirim tercihleri (Ayarlar'dan taşındı); `/account#notifications` buraya iner. */
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const route = useRoute()

const root = ref<HTMLElement | null>(null)

// İçerik veriyle birlikte geldiği için kaydırma burada yapılır.
watch(
  [() => companyData.data.value !== undefined, () => route.hash],
  async ([ready, hash]) => {
    if (!ready || hash !== '#notifications') return
    await nextTick()
    root.value?.scrollIntoView({ block: 'start' })
  },
  { immediate: true, flush: 'post' },
)
</script>

<template>
  <section id="notifications" ref="root">
    <QueryState
      skeleton="card"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <NotificationsPanel
        v-if="companyData.data.value"
        :settings="companyData.data.value.settings"
      />
    </QueryState>
  </section>
</template>
