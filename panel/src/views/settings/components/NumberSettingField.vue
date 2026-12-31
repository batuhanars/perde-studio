<script setup lang="ts">
import type { ShopSettings } from '@shared/domain/catalog'
import type { NumberSettingKey } from '@/composables/useNumberSetting'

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
  /** Ayar yazabilen hesapta da kapalı tutar (telefonda salt okunur abonelik). */
  readOnly?: boolean
}>()
const settingsWrite = useSettingsWrite()
const canWrite = computed(() => settingsWrite.canWrite.value && props.readOnly !== true)
const { t } = useI18n()
const { draft, invalid, errorText, pending, commit: save } = useNumberSetting(props)

async function commit(): Promise<void> {
  if (canWrite.value) await save()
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
        @input="invalid = false"
        @blur="commit"
        @keydown.enter.prevent="commit"
      />
      <span class="text-muted-foreground text-sm font-medium">{{ unit }}</span>
      <span v-if="pending" class="text-muted-foreground text-sm">
        {{ t('settings.allowance.saving') }}
      </span>
    </div>
    <p v-if="invalid" class="text-destructive text-sm font-medium">{{ invalidText }}</p>
    <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
  </div>
</template>
