<script setup lang="ts">
import { parseNum } from '@shared/domain/measurement'
import FabricBars from './FabricBars.vue'
import SetupQuestion from './SetupQuestion.vue'
import type { SetupFlow } from './useSetupFlow'

defineProps<{ flow: SetupFlow }>()
</script>

<template>
  <FabricBars :ratio="flow.savedPleats[0]?.ratio ?? 1" :allowance-cm="parseNum(flow.allowance)" />
  <SetupQuestion
    :title="$t('light.setup.allowance.title')"
    :text="$t('light.setup.allowance.text')"
  />
  <div class="space-y-1.5">
    <Label for="setup-allowance">{{ $t('light.setup.allowance.label') }}</Label>
    <div class="flex items-center gap-2">
      <Input
        id="setup-allowance"
        v-model="flow.allowance"
        class="h-12 flex-1"
        inputmode="decimal"
        autocomplete="off"
        @input="flow.clearError"
      />
      <span class="text-muted-foreground">cm</span>
    </div>
  </div>
</template>
