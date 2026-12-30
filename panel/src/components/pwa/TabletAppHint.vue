<script setup lang="ts">
import { Tablet, X } from 'lucide-vue-next'
import { PLAY_LIVE, PLAY_URL } from '@/lib/appLinks'

/** Android tablette tam panelin üstünde uygulama önerisi. Engellemez; kapatılınca bu cihazda bir daha çıkmaz. */
const auth = useAuthStore()
const { isAndroidTablet } = usePanelView()
const dismissed = useLocalStorage('tablet-app-hint-dismissed', false)

const visible = computed(
  () => PLAY_LIVE && isAndroidTablet && !!auth.status?.companyId && !dismissed.value,
)
</script>

<template>
  <aside
    v-if="visible"
    :aria-label="$t('nav.tabletApp')"
    class="bg-card flex shrink-0 items-center gap-3 border-b py-2 pr-2 pl-6"
  >
    <Tablet class="text-primary size-5 shrink-0" aria-hidden="true" />
    <p class="min-w-0 flex-1 text-sm">{{ $t('tabletHint.text') }}</p>
    <Button as-child class="h-11 shrink-0">
      <a :href="PLAY_URL" target="_blank" rel="noopener">{{ $t('getApp.download') }}</a>
    </Button>
    <button
      type="button"
      class="text-muted-foreground focus-visible:ring-ring flex size-11 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-3"
      :aria-label="$t('tabletHint.dismiss')"
      @click="dismissed = true"
    >
      <X class="size-5" aria-hidden="true" />
    </button>
  </aside>
</template>
