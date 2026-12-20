<script setup lang="ts">
import type { BackupOfferInfo } from '@/composables/useMeasureEditor'

/**
 * Tarayıcı yedeği şeridi (Web D7b, contract §1e): ekran açılınca o sipariş için kaydedilmemiş bir taslak bulunduysa.
 * Geri Yükle (oda seçilir, taslak yüklenir) · Sil. Oda sunucuda silinmişse yalnız Sil.
 */
const props = defineProps<{ offer: BackupOfferInfo }>()
const emit = defineEmits<{ restore: []; discard: [] }>()

const when = computed(() =>
  new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(props.offer.backup.savedAt),
  ),
)
</script>

<template>
  <div
    class="bg-muted/50 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2 text-sm"
    role="alert"
    data-testid="backup-banner"
  >
    <div class="space-y-0.5">
      <p class="text-foreground font-semibold">
        {{
          offer.kind === 'gone'
            ? $t('records.measureEdit.backup.gone', { name: offer.backup.room.name, when })
            : $t('records.measureEdit.backup.found', { name: offer.backup.room.name, when })
        }}
      </p>
      <p v-if="offer.kind === 'restorable' && offer.serverChanged" class="text-muted-foreground">
        {{ $t('records.measureEdit.backup.serverChanged') }}
      </p>
    </div>
    <div class="flex gap-2">
      <Button
        v-if="offer.kind === 'restorable'"
        size="sm"
        data-testid="backup-restore"
        @click="emit('restore')"
      >
        {{ $t('records.measureEdit.backup.restore') }}
      </Button>
      <Button size="sm" variant="outline" data-testid="backup-discard" @click="emit('discard')">
        {{ $t('records.measureEdit.backup.discard') }}
      </Button>
    </div>
  </div>
</template>
