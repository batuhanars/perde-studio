import { buildFabricInput, validatePleatType } from '@shared/domain/catalog'
import { createPleatType, nextFabricAllowance } from '@shared/domain/catalogSettingsWrite'
import { formatMeasurement, parseNum } from '@shared/domain/measurement'
import { firstProduct } from '@shared/domain/setupExample'
import type { PersistedState } from '@shared/persistence/buildState'
import { newId } from '@shared/lib/id'
import { pleatTypeWriteEntries } from '@shared/sync/catalogSettingsWrite'
import { settingsWriteEntries } from '@shared/sync/settingsWrite'
import type { LocalRowEntry } from '@shared/sync/pushPayload'
import { fabricEntries } from '@/lib/fabricEntries'
import { notifySuccess } from '@/lib/notify'

/**
 * Kurulum akışı: adım, taslaklar ve "Devam"ın sunucuya kaydetmesi. Sıra ve kural Android'deki gibi: her "Devam"
 * hemen yazar; boş formla geçmek yeni kayıt açmaz.
 */
export type SetupStep = 'welcome' | 'pleat' | 'allowance' | 'product' | 'done'
export const QUESTION_STEPS: readonly SetupStep[] = ['pleat', 'allowance', 'product']
const ORDER: readonly SetupStep[] = ['welcome', ...QUESTION_STEPS, 'done']

export type ProductCategory = 'fabric' | 'mechanical'
export const productUnit = (category: ProductCategory) => (category === 'mechanical' ? 'm2' : 'mt')

export function useSetupFlow(data: () => PersistedState) {
  const write = useCompanyWrite()
  const { writeErrorText } = useWriteError()
  const { t } = useI18n()

  const step = ref<SetupStep>('welcome')
  const pleat = reactive({ name: '', ratio: '' })
  /** `null`: dokunulmadı, alan kayıtlı payı gösterir. */
  const allowanceDraft = ref<string | null>(null)
  const product = reactive({
    category: 'fabric' as ProductCategory,
    brand: '',
    model: '',
    color: '',
    priceText: '',
  })
  const ruleError = ref<string | null>(null)
  // `isPending` bir tur geç döner; çift dokunuş ikinci kayıt açmasın diye kendi bayrağı.
  const busy = ref(false)

  const savedPleats = computed(() => data().pleatTypes.filter((item) => item.archivedAt === null))
  const savedProduct = computed(() => firstProduct(data().fabrics))
  const allowance = computed({
    get: () => {
      const saved = data().settings.fabricAllowanceCm
      return allowanceDraft.value ?? (saved === null ? '' : formatMeasurement(saved))
    },
    set: (text: string) => (allowanceDraft.value = text),
  })
  const draftEmpty = computed(() => pleat.name.trim() === '' && pleat.ratio.trim() === '')
  const pleatValid = computed(
    () => !draftEmpty.value && validatePleatType(pleat.name, pleat.ratio, data().pleatTypes).ok,
  )
  const built = computed(() =>
    buildFabricInput({ ...product, unit: productUnit(product.category) }),
  )
  const canContinue = computed(() => {
    if (step.value === 'pleat') {
      return draftEmpty.value ? savedPleats.value.length > 0 : pleatValid.value
    }
    if (step.value === 'allowance') return parseNum(allowance.value) !== null
    if (step.value === 'product') return savedProduct.value !== null || built.value.ok
    return true
  })
  const errorText = computed(
    () => ruleError.value ?? (write.error.value ? writeErrorText(write.error.value) : null),
  )

  function clearError(): void {
    ruleError.value = null
    write.reset()
  }

  function go(offset: 1 | -1): boolean {
    const next = ORDER[ORDER.indexOf(step.value) + offset]
    if (next === undefined) return false
    clearError()
    step.value = next
    return true
  }

  /** `false`: kaydedilemedi; hata sayfada durur, yazılan kaybolmaz. */
  async function push(entries: readonly LocalRowEntry[], message: string): Promise<boolean> {
    busy.value = true
    try {
      await write.mutateAsync(entries)
    } catch {
      return false
    } finally {
      busy.value = false
    }
    notifySuccess(t(message))
    return true
  }

  async function savePleat(): Promise<boolean> {
    if (draftEmpty.value) return true
    const outcome = createPleatType(pleat.name, pleat.ratio, data().pleatTypes, newId())
    if (!outcome.ok) {
      ruleError.value = outcome.error
      return false
    }
    if (!(await push(pleatTypeWriteEntries(outcome.pleat), 'feedback.pleatAdded'))) return false
    pleat.name = ''
    pleat.ratio = ''
    return true
  }

  async function saveAllowance(): Promise<boolean> {
    const settings = data().settings
    const result = nextFabricAllowance(settings.fabricAllowanceCm, parseNum(allowance.value))
    if (!result.ok) return false
    if (!result.changed) return true
    const next = { ...settings, fabricAllowanceCm: result.value }
    return push(settingsWriteEntries(next, settings), 'feedback.settingsSaved')
  }

  async function saveProduct(): Promise<boolean> {
    if (savedProduct.value !== null) return true
    if (!built.value.ok) return false
    const outcome = fabricEntries(built.value.input, data().brands, data().fabrics)
    if (outcome === null) return false
    if (!outcome.ok) {
      ruleError.value = t(`catalog.errors.${outcome.reason}`)
      return false
    }
    return push(outcome.entries, 'feedback.productAdded')
  }

  /** "Devam": yazılanı kaydeder, sonra ilerler. */
  async function submit(): Promise<void> {
    if (busy.value || !canContinue.value) return
    const from = step.value
    clearError()
    const save = { pleat: savePleat, allowance: saveAllowance, product: saveProduct }
    const saved = from === 'welcome' || from === 'done' ? true : await save[from]()
    // Kayıt sürerken geri dönüldüyse sayfa yerinde kalır.
    if (saved && step.value === from) go(1)
  }

  return reactive({
    step,
    pleat,
    allowance,
    product,
    errorText,
    busy,
    savedPleats,
    savedProduct,
    pleatValid,
    canContinue,
    clearError,
    /** "Bir Pile Daha Ekle": kaydeder, formu boşaltır. */
    addPleat: async () => {
      if (busy.value || !pleatValid.value) return
      clearError()
      await savePleat()
    },
    submit,
    /** "Sonra" ve "Başla": kaydetmeden ilerler. */
    skip: () => go(1),
    /** `false`: ilk sayfadayız. */
    back: () => go(-1),
  })
}

export type SetupFlow = ReturnType<typeof useSetupFlow>
