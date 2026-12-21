<script setup lang="ts">
import type { ShopSettings } from '@shared/domain/catalog'
import { nextFabricAllowance, nextQuantityRule } from '@shared/domain/catalogSettingsWrite'
import { formatMeasurement, parseNum } from '@shared/domain/measurement'
import { settingsWriteEntries } from '@shared/sync/settingsWrite'

type NumberSettingKey =
  'fabricAllowanceCm' | 'minPliseM2' | 'minMechanicalM2' | 'quantityRoundStep' | 'ribbonSpacingCm'

/**
 * Sayı ayarı alanı (Web D10b §3.4): tabletin tuş takımı alanının karşılığı. Giriş metin + `parseNum` (virgül); boş
 * = `null` ("—" yer tutucu), geçersizde uyarı ve kayıt yok. Kayıt biçimi `NotificationsPanel` gibi: Enter ya da
 * alandan çıkış. Kural tek yerde: pay `nextFabricAllowance` (≥ 0), diğerleri `nextQuantityRule` (> 0). Yazım
 * `settingsWriteEntries` ile yalnız değişen sütunu gönderir.
 */
const props = defineProps<{
  id: string
  label: string
  unit: string
  settingKey: NumberSettingKey
  settings: ShopSettings
  /** Geçersiz giriş uyarısı. */
  invalidText: string
  /** En az bu kadar ondalık gösterilir (yuvarlama adımı: 0,1 → "0,10"); fazlası kırpılmaz. */
  minDecimals?: number
}>()
const { canWrite } = useSettingsWrite()
const write = useCompanyWrite()
const { writeErrorText } = useWriteError()
const { t } = useI18n()

const draft = ref('')
const invalid = ref(false)
const saved = ref(false)

/** Değeri virgüllü yazar, en az `minDecimals` ondalıkla; daha uzun ondalık olduğu gibi kalır. */
function textOf(value: number | null): string {
  if (value === null) return ''
  const text = formatMeasurement(value)
  const minDecimals = props.minDecimals ?? 0
  const [whole, fraction = ''] = text.split(',')
  return fraction.length >= minDecimals || minDecimals === 0
    ? text
    : `${whole},${fraction.padEnd(minDecimals, '0')}`
}

// Kayıtlı değer değişince (kaydetme, yenileme) alan onunla eşlenir.
watch(
  () => props.settings[props.settingKey],
  (value) => {
    draft.value = textOf(value)
  },
  { immediate: true },
)

const errorText = computed(() => (write.error.value ? writeErrorText(write.error.value) : null))

async function commit(): Promise<void> {
  if (!canWrite.value || write.isPending.value) return
  const text = draft.value.trim()
  // Boş alan kuralı kaldırır (`null`); dolu ama ayrıştırılamayan metin (negatif, harf) geçersizdir, boşa düşmez.
  const parsed = text === '' ? null : parseNum(text)
  const current = props.settings[props.settingKey]
  const result =
    parsed === null && text !== ''
      ? ({ ok: false } as const)
      : props.settingKey === 'fabricAllowanceCm'
        ? nextFabricAllowance(current, parsed)
        : nextQuantityRule(current, parsed)
  if (!result.ok) {
    invalid.value = true
    saved.value = false
    return
  }
  invalid.value = false
  draft.value = textOf(result.value)
  if (!result.changed) return
  saved.value = false
  try {
    await write.mutateAsync(
      settingsWriteEntries({ ...props.settings, [props.settingKey]: result.value }, props.settings),
    )
    saved.value = true
  } catch {
    // hata altta gösterilir; girilen değer durur
  }
}
</script>

<template>
  <div class="space-y-1.5">
    <Label :for="id">{{ label }}</Label>
    <div class="flex items-center gap-2">
      <Input
        :id="id"
        v-model="draft"
        class="w-32"
        inputmode="decimal"
        autocomplete="off"
        placeholder="—"
        :disabled="!canWrite"
        :aria-invalid="invalid"
        @input="((invalid = false), (saved = false))"
        @blur="commit"
        @keydown.enter.prevent="commit"
      />
      <span class="text-muted-foreground text-sm font-medium">{{ unit }}</span>
      <span v-if="write.isPending.value" class="text-muted-foreground text-sm">
        {{ t('settings.allowance.saving') }}
      </span>
      <span v-else-if="saved" class="text-sm text-green-600">
        {{ t('settings.allowance.saved') }}
      </span>
    </div>
    <p v-if="invalid" class="text-destructive text-sm font-medium">{{ invalidText }}</p>
    <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
  </div>
</template>
