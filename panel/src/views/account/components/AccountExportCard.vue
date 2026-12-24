<script setup lang="ts">
import { downloadCompanyExcel } from '@/lib/companyExport'

/** Verilerimi dışa aktar (DA1): salt okunur firmada da çalışır. `/account#export` buraya iner. */
const props = defineProps<{ companyName: string | null }>()

const { messageFor } = useErrorMessage()
const route = useRoute()

const root = ref<HTMLElement | null>(null)
const busy = ref(false)
const error = ref<string | null>(null)

// Üstteki kartlar veriyle büyür: kaydırma veri geldikten sonra yapılır.
const companyData = useCompanyData()
watch(
  [() => companyData.data.value !== undefined, () => route.hash],
  async ([ready, hash]) => {
    if (!ready || hash !== '#export') return
    await nextTick()
    root.value?.scrollIntoView({ block: 'start' })
  },
  { immediate: true, flush: 'post' },
)

async function download() {
  busy.value = true
  error.value = null
  try {
    await downloadCompanyExcel(props.companyName)
  } catch (cause) {
    error.value = messageFor(cause, 'records.errors')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section id="export" ref="root">
    <Card class="gap-4 p-5">
      <h2 class="text-muted-foreground text-xs font-bold tracking-widest uppercase">
        {{ $t('accountPage.export.title') }}
      </h2>
      <p class="text-muted-foreground text-sm">{{ $t('accountPage.export.description') }}</p>
      <div>
        <Button variant="outline" :disabled="busy" @click="download">
          {{ $t(busy ? 'accountPage.export.busy' : 'accountPage.export.button') }}
        </Button>
      </div>
      <p v-if="error" role="alert" class="text-destructive text-sm">{{ error }}</p>
    </Card>
  </section>
</template>
