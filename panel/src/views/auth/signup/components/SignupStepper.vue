<script setup lang="ts">
import { Check } from 'lucide-vue-next'
import { SIGNUP_STEPS } from '@/types/signup'

/** 1 tabanlı geçerli adım */
defineProps<{ current: number }>()
</script>

<template>
  <ol class="flex items-center justify-between gap-2" :aria-label="$t('signup.stepsLabel')">
    <li
      v-for="(step, index) in SIGNUP_STEPS"
      :key="step"
      class="flex min-w-0 flex-1 flex-col items-center gap-1.5"
      :aria-current="index + 1 === current ? 'step' : undefined"
    >
      <span
        :class="[
          'flex size-7 items-center justify-center rounded-full text-xs font-semibold',
          index + 1 < current
            ? 'bg-primary text-primary-foreground'
            : index + 1 === current
              ? 'border-primary text-primary border-2'
              : 'border-border text-muted-foreground border',
        ]"
      >
        <Check v-if="index + 1 < current" class="size-4" />
        <template v-else>{{ index + 1 }}</template>
      </span>
      <span
        :class="[
          'max-w-full truncate text-xs',
          index + 1 === current ? 'text-foreground font-medium' : 'text-muted-foreground',
        ]"
      >
        {{ $t(`signup.steps.${step}`) }}
      </span>
    </li>
  </ol>
</template>
