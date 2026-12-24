<script lang="ts" setup>
import type { ToasterProps } from 'vue-sonner'
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
  XIcon,
} from '@lucide/vue'
import { Toaster as Sonner } from 'vue-sonner'
import { cn } from '@/lib/utils'

const props = defineProps<ToasterProps>()
</script>

<template>
  <Sonner
    :class="cn('toaster group', props.class)"
    :style="{
      '--normal-bg': 'var(--popover)',
      '--normal-text': 'var(--popover-foreground)',
      '--normal-border': 'var(--border)',
      '--border-radius': 'var(--radius)',
      '--success-bg': 'var(--alert-success-bg)',
      '--success-text': 'var(--alert-success)',
      '--success-border': 'var(--alert-success-border)',
      '--info-bg': 'var(--alert-info-bg)',
      '--info-text': 'var(--alert-info)',
      '--info-border': 'var(--alert-info-border)',
      '--warning-bg': 'var(--alert-warning-bg)',
      '--warning-text': 'var(--alert-warning)',
      '--warning-border': 'var(--alert-warning-border)',
      '--error-bg': 'var(--alert-error-bg)',
      '--error-text': 'var(--alert-error)',
      '--error-border': 'var(--alert-error-border)',
    }"
    v-bind="props"
  >
    <template #success-icon>
      <CircleCheckIcon class="size-4" />
    </template>
    <template #info-icon>
      <InfoIcon class="size-4" />
    </template>
    <template #warning-icon>
      <TriangleAlertIcon class="size-4" />
    </template>
    <template #error-icon>
      <OctagonXIcon class="size-4" />
    </template>
    <template #loading-icon>
      <div>
        <Loader2Icon class="size-4 animate-spin" />
      </div>
    </template>
    <template #close-icon>
      <XIcon class="size-4" />
    </template>
  </Sonner>
</template>
