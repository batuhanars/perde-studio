import { classifyError } from '@/lib/errors'

const CODE = /^\d{6}$/

/** 6 haneli kodun yazılması ve gönderilmesi: tek hata metni, yanlış kodda alan boşalır. */
export function useSecondStepCode(submit: (code: string) => Promise<void>) {
  const { t, te } = useI18n()
  const code = ref('')
  const busy = ref(false)
  const errorText = ref<string | null>(null)
  const digits = computed(() => code.value.replace(/\s/g, ''))
  const isComplete = computed(() => CODE.test(digits.value))

  function messageOf(error: unknown): string {
    const key = `secondStep.errors.${classifyError(error)}`
    return t(te(key) ? key : 'secondStep.errors.unknown')
  }

  async function send(): Promise<void> {
    if (!isComplete.value || busy.value) return
    busy.value = true
    errorText.value = null
    try {
      await submit(digits.value)
    } catch (error) {
      errorText.value = messageOf(error)
      if (classifyError(error) === 'invalid_code') code.value = ''
    } finally {
      busy.value = false
    }
  }

  function clear(): void {
    code.value = ''
    errorText.value = null
  }

  return { code, busy, errorText, isComplete, send, clear, messageOf }
}
