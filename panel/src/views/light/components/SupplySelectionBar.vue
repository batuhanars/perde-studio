<script setup lang="ts">
import { supplyStatusLabel, type SupplyStatus } from '@shared/domain/supplyStatus'
import type { useSupplyMarking } from '@/composables/useSupplyMarking'

const STATUSES: readonly SupplyStatus[] = ['ordered', 'in_production', 'in_shop']

/** Altta sabit: işaretleme sonucu (Geri Al) ve seçilenlerin toplu durumu. */
const props = defineProps<{ marking: ReturnType<typeof useSupplyMarking>; count: number }>()
defineEmits<{ mark: [status: SupplyStatus]; clear: [] }>()
const { busy, error, outcome, undo, dismiss } = props.marking
const { t } = useI18n()
</script>

<template>
  <div
    v-if="error || outcome || count > 0"
    class="bg-background sticky bottom-0 z-10 space-y-2 border-t p-3"
  >
    <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>
    <AlertMessage v-if="outcome && outcome.warnings.length > 0" variant="warning">
      <p v-for="warning in outcome.warnings" :key="warning">{{ warning }}</p>
    </AlertMessage>
    <div v-if="error || outcome" class="flex items-center gap-2" role="status">
      <p class="min-w-0 flex-1 text-sm font-semibold">{{ outcome?.done }}</p>
      <Button
        v-if="outcome && outcome.written.length > 0"
        variant="outline"
        class="h-11"
        :disabled="busy"
        @click="undo"
      >
        {{ t('supply.undo') }}
      </Button>
      <Button variant="ghost" class="h-11" @click="dismiss">{{ t('supply.close') }}</Button>
    </div>
    <template v-if="count > 0">
      <div class="flex items-center justify-between gap-2">
        <p class="text-sm font-semibold">{{ t('supply.selected', { count }) }}</p>
        <Button variant="ghost" class="h-11" :disabled="busy" @click="$emit('clear')">
          {{ t('supply.cancel') }}
        </Button>
      </div>
      <div class="flex gap-2">
        <Button
          v-for="status in STATUSES"
          :key="status"
          :variant="status === 'in_shop' ? 'default' : 'outline'"
          class="h-11 min-w-0 flex-1 px-1 text-sm"
          :disabled="busy"
          @click="$emit('mark', status)"
        >
          {{ supplyStatusLabel(status) }}
        </Button>
      </div>
    </template>
  </div>
</template>
