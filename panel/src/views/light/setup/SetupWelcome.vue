<script setup lang="ts">
import { Package, Ruler, Tag } from 'lucide-vue-next'
import CurtainPicture from './CurtainPicture.vue'

defineProps<{ name: string | null }>()

const questions = [
  { icon: Ruler, label: 'light.setup.welcome.pleat' },
  { icon: Tag, label: 'light.setup.welcome.allowance' },
  { icon: Package, label: 'light.setup.welcome.product' },
]
</script>

<template>
  <div class="bg-primary dark:bg-surface-alt -mx-4 -mt-4 py-6">
    <CurtainPicture :ratio="2.5" />
  </div>
  <h1 class="text-2xl font-bold break-words">
    {{
      name === null ? $t('light.setup.welcome.title') : $t('light.setup.welcome.named', { name })
    }}
  </h1>
  <p class="text-muted-foreground">{{ $t('light.setup.welcome.text') }}</p>
  <ul class="space-y-2">
    <li v-for="question in questions" :key="question.label" class="flex min-h-9 items-center gap-3">
      <component :is="question.icon" class="text-primary size-5 shrink-0" aria-hidden="true" />
      <span class="font-semibold">{{ $t(question.label) }}</span>
    </li>
  </ul>
</template>
