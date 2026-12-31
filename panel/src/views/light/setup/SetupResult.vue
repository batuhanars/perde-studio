<script setup lang="ts">
import { EXAMPLE_HEIGHT_CM, EXAMPLE_WIDTH_CM, type ExampleBill } from '@shared/domain/setupExample'

const props = defineProps<{ bill: ExampleBill }>()
const { t } = useI18n()

const lead = computed(() =>
  props.bill.mechanical
    ? t('light.setup.done.mechanical', { width: EXAMPLE_WIDTH_CM, height: EXAMPLE_HEIGHT_CM })
    : t('light.setup.done.fabric', { width: EXAMPLE_WIDTH_CM }),
)
</script>

<template>
  <h1 class="text-2xl font-bold">
    {{ bill.complete ? $t('light.setup.done.ready') : $t('light.setup.done.canStart') }}
  </h1>
  <p class="text-muted-foreground text-sm">{{ lead }}</p>
  <dl class="bg-card rounded-xl border px-4 py-1">
    <div
      v-for="row in bill.rows"
      :key="row.label"
      class="flex items-center justify-between gap-3 border-b py-2.5"
    >
      <dt class="min-w-0 break-words">{{ row.label }}</dt>
      <dd class="shrink-0 font-bold tabular-nums" :class="row.value === '?' && 'text-eksik-text'">
        {{ row.value }}
      </dd>
    </div>
    <div class="flex items-center justify-between gap-3 py-2.5">
      <dt class="text-lg font-bold">{{ $t('light.setup.done.total') }}</dt>
      <dd class="text-2xl font-bold tabular-nums" :class="bill.total === '?' && 'text-eksik-text'">
        {{ bill.total }}
      </dd>
    </div>
  </dl>
  <p class="text-muted-foreground text-sm">
    {{ bill.complete ? $t('light.setup.done.editable') : $t('light.setup.done.missing') }}
  </p>
</template>
