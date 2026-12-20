<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next'

/**
 * Ölçü ekranı üst şeridi (Web D6, tablet `TopBar`): geri oku, müşteri adı + "Sipariş #N · durum · oda", "N ölçü eksik" hapı,
 * kayıt durumu. Web D7b: birincil düğme **Kaydet** (oda temizken pasif, Ctrl+S ipucu), "Düzenlemeyi Bitir" ikincil. Kayıt durumu
 * "Bu odada kaydedilmemiş değişiklik var" (renk + nokta + metin) / Kaydediliyor… / Kaydedildi / Kaydedilemedi.
 * Geri oku ile bitir düğmesi aynı çıkış yolunu kullanır (üst bileşen).
 */
defineProps<{
  customerName: string
  subtitle: string
  missingText: string | null
  statusText: string
  statusFailed: boolean
  retryVisible: boolean
  retryDisabled: boolean
  /** Seçili odada kaydedilmemiş değişiklik var. */
  dirty: boolean
  saving: boolean
  /** Kaydet düğmesi basılabilir (kirli, kayıt sürmüyor, salt okunur değil). */
  canSave: boolean
  /** "Ctrl+S" ya da "⌘S". */
  saveShortcut: string
}>()
const emit = defineEmits<{ back: []; finish: []; retry: []; save: [] }>()
</script>

<template>
  <header class="bg-background flex h-[68px] shrink-0 items-center gap-3 border-b px-5">
    <button
      type="button"
      class="border-line-strong hover:bg-accent focus-visible:ring-ring bg-card text-text-secondary grid size-12 shrink-0 place-items-center rounded-xl border outline-none focus-visible:ring-3"
      :aria-label="$t('records.measureEdit.back')"
      :title="$t('records.measureEdit.back')"
      data-testid="measure-back"
      @click="emit('back')"
    >
      <ArrowLeft class="size-6" />
    </button>

    <div class="flex min-w-0 flex-1 flex-col justify-center gap-px pr-3">
      <h1 class="text-foreground truncate text-[22px] leading-tight font-bold">
        {{ customerName }}
      </h1>
      <p class="text-muted-foreground truncate text-[13px] leading-tight font-medium">
        {{ subtitle }}
      </p>
    </div>

    <div class="flex items-center gap-3">
      <p
        v-if="missingText"
        class="border-eksik-border bg-eksik-bg-alt text-eksik-dark flex items-center gap-2.5 rounded-full border px-4 py-2 text-[15px] font-semibold"
        data-testid="missing-pill"
      >
        <span
          class="bg-eksik-border grid size-[22px] place-items-center rounded-full text-[15px] font-bold text-white"
          aria-hidden="true"
        >
          ?
        </span>
        {{ missingText }}
      </p>
      <p
        class="text-muted-foreground text-sm"
        :class="[
          statusFailed ? 'text-destructive font-semibold' : '',
          dirty && !statusFailed ? 'text-eksik-dark font-semibold' : '',
        ]"
        role="status"
        aria-live="polite"
        data-testid="save-status"
      >
        <span
          v-if="dirty && !statusFailed"
          class="bg-eksik-border mr-1.5 inline-block size-2 rounded-full align-middle"
          aria-hidden="true"
        />
        {{ statusText }}
      </p>
      <Button
        v-if="retryVisible"
        size="sm"
        variant="outline"
        :disabled="retryDisabled"
        @click="emit('retry')"
      >
        {{ $t('records.measureEdit.status.retry') }}
      </Button>
      <button
        type="button"
        class="bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:ring-ring flex min-h-12 items-center gap-2 rounded-xl px-5 text-base font-bold shadow-[0_2px_0_var(--primary-hover)] outline-none focus-visible:ring-3 disabled:pointer-events-none disabled:opacity-50"
        :disabled="!canSave"
        data-testid="measure-save"
        @click="emit('save')"
      >
        {{ saving ? $t('records.measureEdit.save.saving') : $t('records.measureEdit.save.button') }}
        <kbd class="bg-primary-foreground/20 rounded px-1.5 py-0.5 text-xs font-semibold">{{
          saveShortcut
        }}</kbd>
      </button>
      <button
        type="button"
        class="border-line-strong hover:bg-accent focus-visible:ring-ring bg-card text-text-secondary min-h-12 rounded-xl border px-5 text-base font-bold outline-none focus-visible:ring-3"
        data-testid="measure-finish"
        @click="emit('finish')"
      >
        {{ $t('records.measureEdit.finish') }}
      </button>
    </div>
  </header>
</template>
