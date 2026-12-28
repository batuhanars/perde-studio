<script setup lang="ts">
import { recentColors } from '@shared/domain/recentColors'

/**
 * "Son kullanılanlar" renk yuvarlakları (Teslim Revize BK): firmanın işlerinde kullanılmış hex renkler, en yeni üstte.
 * Tıklamak o rengi `pick` ile yollar; yazım yolu çağıranın (renk girdisiyle aynı). Liste boşsa hiçbir şey çizilmez.
 */
defineProps<{ disabled?: boolean; selected?: string | null }>()
const emit = defineEmits<{ pick: [hex: string] }>()

const { data } = useCompanyData()
const colors = computed(() => recentColors(data.value?.orders ?? []))
</script>

<template>
  <div v-if="colors.length > 0" class="space-y-1">
    <p class="text-muted-foreground text-xs font-semibold">
      {{ $t('records.measureEdit.options.recentColors') }}
    </p>
    <div class="flex flex-wrap gap-2">
      <button
        v-for="hex in colors"
        :key="hex"
        type="button"
        :disabled="disabled"
        :aria-label="$t('records.measureEdit.options.recentColor', { hex })"
        :data-tip="hex"
        class="size-7 rounded-full border disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:size-10"
        :class="hex === selected?.toUpperCase() ? 'ring-primary ring-2 ring-offset-2' : ''"
        :style="{ backgroundColor: hex }"
        @click="emit('pick', hex)"
      />
    </div>
  </div>
</template>
