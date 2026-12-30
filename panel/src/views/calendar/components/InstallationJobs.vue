<script setup lang="ts">
import { INSTALLATION_ENTRY_TEXT } from '@shared/domain/installation'
import type { PersistedState } from '@shared/persistence/buildState'
import InstallationTarget from './InstallationTarget.vue'

/**
 * Takvim formunda "Montaj" (TM1 §2): müşterinin işi seçilir. `save` işin montaj gününü yazar (`calendar_save`
 * çağrılmaz); açık iş yoksa kayıt "Diğer" olarak girilir.
 */
const props = defineProps<{ state: PersistedState | undefined; customerId: string | null }>()
defineEmits<{ addAsOther: [customerName: string] }>()

const { customer, jobs, selected, order, select } = useInstallationEntry(() => props)
const target = useTemplateRef<InstanceType<typeof InstallationTarget>>('target')

const busy = computed(() => target.value?.busy ?? false)
const canSave = computed(
  () => target.value !== null && !target.value.disabled && !target.value.busy,
)

async function save(day: string, time: string | null): Promise<boolean> {
  if (!day || !canSave.value) return false
  return target.value!.save(day, time)
}

defineExpose({ selected, canSave, busy, save })
</script>

<template>
  <div v-if="customer" class="space-y-2">
    <template v-if="jobs.length === 0">
      <p class="text-muted-foreground text-sm">{{ INSTALLATION_ENTRY_TEXT.noOpenJob }}</p>
      <Button
        type="button"
        variant="outline"
        class="h-11 w-full"
        @click="$emit('addAsOther', customer.name)"
      >
        {{ INSTALLATION_ENTRY_TEXT.addAsOther }}
      </Button>
    </template>
    <template v-else>
      <p id="installation-jobs" class="text-sm font-medium">{{ INSTALLATION_ENTRY_TEXT.job }}</p>
      <div class="grid gap-2" role="radiogroup" aria-labelledby="installation-jobs">
        <button
          v-for="job in jobs"
          :key="job.orderId"
          type="button"
          role="radio"
          :aria-checked="job.orderId === selected?.orderId"
          class="focus-visible:ring-ring min-h-12 rounded-lg border px-3 py-2 text-left text-sm outline-none focus-visible:ring-3"
          :class="job.orderId === selected?.orderId ? 'border-primary bg-muted' : 'hover:bg-accent'"
          @click="select(job.orderId)"
        >
          <span class="text-foreground block font-semibold tabular-nums">{{ job.label }}</span>
          <span v-if="job.current" class="text-muted-foreground block tabular-nums">
            {{ job.current }}
          </span>
        </button>
      </div>
      <p v-if="selected?.current" class="text-alert-warning text-sm font-medium">
        {{ INSTALLATION_ENTRY_TEXT.willReplace }}
      </p>
      <InstallationTarget v-if="order" ref="target" :key="order.id" :order="order" />
    </template>
  </div>
</template>
