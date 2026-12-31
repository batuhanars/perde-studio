<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import { formatMeasurement, parseNum } from '@shared/domain/measurement'
import CurtainPicture from './CurtainPicture.vue'
import FabricBars from './FabricBars.vue'
import SetupQuestion from './SetupQuestion.vue'
import type { SetupFlow } from './useSetupFlow'

const props = defineProps<{ flow: SetupFlow }>()

const ratio = computed(() => {
  const typed = parseNum(props.flow.pleat.ratio)
  return typed !== null && typed > 0 ? typed : (props.flow.savedPleats.at(-1)?.ratio ?? null)
})
</script>

<template>
  <CurtainPicture :ratio="ratio" />
  <FabricBars :ratio="ratio" :allowance-cm="null" />
  <SetupQuestion :title="$t('light.setup.pleat.title')" :text="$t('light.setup.pleat.text')" />
  <ul v-if="flow.savedPleats.length">
    <li
      v-for="item in flow.savedPleats"
      :key="item.id"
      class="flex min-h-11 items-center justify-between gap-3 border-b"
    >
      <span class="min-w-0 truncate font-semibold">{{ item.name }}</span>
      <span class="shrink-0 font-semibold tabular-nums">
        {{ $t('light.setup.pleat.times', { ratio: formatMeasurement(item.ratio) }) }}
      </span>
    </li>
  </ul>
  <div class="grid grid-cols-[1fr_7rem] gap-2">
    <div class="space-y-1.5">
      <Label for="setup-pleat-name">{{ $t('light.setup.pleat.name') }}</Label>
      <Input
        id="setup-pleat-name"
        v-model="flow.pleat.name"
        class="h-12"
        :placeholder="$t('light.setup.pleat.name')"
        autocomplete="off"
        @input="flow.clearError"
      />
    </div>
    <div class="space-y-1.5">
      <Label for="setup-pleat-ratio">{{ $t('light.setup.pleat.ratio') }}</Label>
      <Input
        id="setup-pleat-ratio"
        v-model="flow.pleat.ratio"
        class="h-12"
        inputmode="decimal"
        autocomplete="off"
        @input="flow.clearError"
      />
    </div>
  </div>
  <Button
    type="button"
    variant="outline"
    class="h-12 w-full border-dashed"
    :disabled="!flow.pleatValid || flow.busy"
    @click="flow.addPleat"
  >
    <Plus class="size-4" aria-hidden="true" />{{ $t('light.setup.pleat.addAnother') }}
  </Button>
</template>
