<script setup lang="ts">
import { Check, ChevronRight, Play, Smartphone } from 'lucide-vue-next'
import type { StartCardState } from '@shared/domain/setupState'
import { VIDEO_PHONE_URL } from '@/lib/appLinks'

/** "Başlangıç" kartı: ilk üç iş; biten satır soluklaşır, üçü bitince kapatılır. */
const props = defineProps<{ card: StartCardState }>()
defineEmits<{ close: [] }>()

const { canInstall } = useInstall()
const guideOpen = ref(false)

const rows = computed(() => [
  { key: 'price', done: props.card.priceDone, to: { name: 'settings-rates' } },
  { key: 'catalog', done: props.card.catalogDone, to: { name: 'catalog' } },
  { key: 'job', done: props.card.jobDone, to: { name: 'newJob' } },
])
</script>

<template>
  <section
    v-if="card.allDone"
    class="bg-card border-primary-border space-y-3 rounded-xl border p-4"
  >
    <div class="space-y-1">
      <h2 class="font-semibold">{{ $t('light.setup.card.doneTitle') }}</h2>
      <p class="text-muted-foreground text-sm">{{ $t('light.setup.card.doneText') }}</p>
    </div>
    <Button variant="outline" class="h-11 w-full" @click="$emit('close')">
      {{ $t('light.setup.card.close') }}
    </Button>
  </section>
  <section v-else class="bg-card border-primary-border rounded-xl border px-4 py-2">
    <h2 class="py-2 font-semibold">
      {{ $t('light.setup.card.title', { done: card.doneCount }) }}
    </h2>
    <ul>
      <li v-for="row in rows" :key="row.key" class="border-t">
        <RouterLink
          :to="row.to"
          class="focus-visible:ring-ring flex min-h-14 items-center gap-3 rounded-md py-2 outline-none focus-visible:ring-3"
        >
          <span
            class="flex size-7 shrink-0 items-center justify-center rounded-full border-2"
            :class="row.done && 'border-primary bg-primary text-primary-foreground'"
          >
            <Check v-if="row.done" class="size-4" aria-hidden="true" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block font-semibold" :class="row.done && 'text-muted-foreground'">
              {{ $t(`light.setup.card.${row.key}.label`) }}
              <span v-if="row.done" class="sr-only">({{ $t('light.setup.card.done') }})</span>
            </span>
            <span v-if="!row.done" class="text-muted-foreground block text-sm">
              {{ $t(`light.setup.card.${row.key}.text`) }}
            </span>
          </span>
          <ChevronRight class="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
        </RouterLink>
      </li>
    </ul>
    <div class="flex flex-wrap gap-2 border-t py-2">
      <Button variant="outline" class="h-11" as-child>
        <a :href="VIDEO_PHONE_URL" target="_blank" rel="noopener">
          <Play class="size-4" aria-hidden="true" />{{ $t('welcomeSteps.videoPhone')
          }}<span class="sr-only"> ({{ $t('layout.opensInNewTab') }})</span>
        </a>
      </Button>
      <Button v-if="canInstall" variant="outline" class="h-11" @click="guideOpen = true">
        <Smartphone class="size-4" aria-hidden="true" />{{ $t('install.title') }}
      </Button>
    </div>
    <InstallGuideDialog :open="guideOpen" @close="guideOpen = false" />
  </section>
</template>
