<script setup lang="ts">
import { isValidReminderDays } from '@shared/domain/deliveryReminders'
import type { ShopSettings } from '@shared/domain/catalog'
import { settingsWriteEntries } from '@shared/sync/settingsWrite'

/**
 * Bildirimler sekmesi (Web D10a §4.5): teslim tarihinden kaç gün önce bildirim gelsin. Tabletle aynı kural:
 * boş = bildirim yok (`null`), `0` geçerli (teslim günü), tam sayı ve `>= 0` değilse kaydedilmez. Kaydetme biçimi de
 * tabletle aynı: Kaydet düğmesi yok, değer girilip onaylanınca (Enter ya da alandan çıkış) anında yazılır.
 * Bildirimin kendisi tablette çalar; panel yalnız günü yazar (bildirim izni düğmesi yok).
 */
const props = defineProps<{ settings: ShopSettings }>()
const { canWrite } = useSettingsWrite()
const write = useCompanyWrite()
const { writeErrorText } = useWriteError()

const draft = ref('')
const invalid = ref(false)
const saved = ref(false)

function textOf(days: number | null): string {
  return days === null ? '' : String(days)
}

// Kayıtlı değer değişince (kaydetme, yenileme) alan onunla eşlenir.
watch(
  () => props.settings.deliveryReminderDays,
  (days) => {
    draft.value = textOf(days)
  },
  { immediate: true },
)

const errorText = computed(() => (write.error.value ? writeErrorText(write.error.value) : null))

/** Metin → gün: boş `null`; yalnız rakamlardan oluşuyorsa sayı; aksi halde `undefined` (geçersiz). */
function parseDays(text: string): number | null | undefined {
  const trimmed = text.trim()
  if (trimmed === '') return null
  if (!/^\d+$/.test(trimmed)) return undefined
  const value = Number(trimmed)
  return isValidReminderDays(value) ? value : undefined
}

async function commit(): Promise<void> {
  if (!canWrite.value || write.isPending.value) return
  const value = parseDays(draft.value)
  if (value === undefined) {
    invalid.value = true
    saved.value = false
    return
  }
  invalid.value = false
  if (value === props.settings.deliveryReminderDays) return
  saved.value = false
  try {
    await write.mutateAsync(
      settingsWriteEntries({ ...props.settings, deliveryReminderDays: value }, props.settings),
    )
    saved.value = true
  } catch {
    // hata altta gösterilir; girilen değer durur
  }
}
</script>

<template>
  <Card class="space-y-3 p-5">
    <h3 class="text-muted-foreground text-xs font-bold tracking-widest uppercase">
      {{ $t('settings.notifications.title') }}
    </h3>
    <div class="space-y-1.5">
      <Label for="reminder-days">{{ $t('settings.notifications.label') }}</Label>
      <div class="flex items-center gap-2">
        <Input
          id="reminder-days"
          v-model="draft"
          class="w-28"
          inputmode="numeric"
          autocomplete="off"
          :disabled="!canWrite"
          :aria-invalid="invalid"
          @input="((invalid = false), (saved = false))"
          @blur="commit"
          @keydown.enter.prevent="commit"
        />
        <span class="text-muted-foreground text-sm">{{ $t('settings.notifications.unit') }}</span>
        <span v-if="write.isPending.value" class="text-muted-foreground text-sm">
          {{ $t('settings.notifications.saving') }}
        </span>
        <span v-else-if="saved" class="text-sm text-green-600">
          {{ $t('settings.notifications.saved') }}
        </span>
      </div>
    </div>
    <p class="text-muted-foreground text-sm">
      {{
        settings.deliveryReminderDays === null
          ? $t('settings.notifications.hintEmpty')
          : $t('settings.notifications.hintTime')
      }}
    </p>
    <p v-if="invalid" class="text-destructive text-sm font-medium">
      {{ $t('settings.notifications.invalid') }}
    </p>
    <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
    <p class="text-muted-foreground text-sm">{{ $t('settings.notifications.tabletNote') }}</p>
  </Card>
</template>
