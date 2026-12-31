import type { ShopSettings } from '@shared/domain/catalog'
import { nextFabricAllowance, nextQuantityRule } from '@shared/domain/catalogSettingsWrite'
import { formatMeasurement, parseNum } from '@shared/domain/measurement'
import { settingsWriteEntries } from '@shared/sync/settingsWrite'
import { notifySuccess } from '@/lib/notify'

export type NumberSettingKey =
  'fabricAllowanceCm' | 'minPliseM2' | 'minMechanicalM2' | 'quantityRoundStep' | 'ribbonSpacingCm'

/**
 * Tek sayı ayarının taslağı ve kaydı (ayar alanı ve "Kumaş Payı" penceresi). Boş = `null`; pay ≥ 0
 * (`nextFabricAllowance`), diğerleri > 0 (`nextQuantityRule`); yalnız değişen sütun yazılır.
 */
export function useNumberSetting(props: {
  settingKey: NumberSettingKey
  settings: ShopSettings
  /** En az bu kadar ondalık gösterilir (yuvarlama adımı: 0,1 → "0,10"); fazlası kırpılmaz. */
  minDecimals?: number
}) {
  const write = useCompanyWrite()
  const { writeErrorText } = useWriteError()
  const { t } = useI18n()

  const draft = ref('')
  const invalid = ref(false)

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

  /** `true`: değer geçerli ve kayıtlı. */
  async function commit(): Promise<boolean> {
    if (write.isPending.value) return false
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
      return false
    }
    invalid.value = false
    draft.value = textOf(result.value)
    if (!result.changed) return true
    try {
      await write.mutateAsync(
        settingsWriteEntries(
          { ...props.settings, [props.settingKey]: result.value },
          props.settings,
        ),
      )
    } catch {
      return false // hata altta gösterilir; girilen değer durur
    }
    notifySuccess(t('feedback.settingsSaved'))
    return true
  }

  return { draft, invalid, errorText, pending: computed(() => write.isPending.value), commit }
}
