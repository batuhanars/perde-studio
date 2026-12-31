import {
  EMPTY_SETUP_RECORD,
  isStartCardVisible,
  shouldOpenSetup,
  startCardState,
  type SetupData,
  type SetupRecord,
} from '@shared/domain/setupState'

/**
 * İlk kurulum ve "Başlangıç" kartının o anki kararı; koşullar uygulamayla aynı saf fonksiyonlardan. Kayıt bu
 * tarayıcıda, üye başına durur.
 */
export function useSetup() {
  const auth = useAuthStore()
  const companyData = useCompanyData()
  const { canWrite } = useOwnerWrite()
  const records = useLocalStorage<Record<string, SetupRecord>>('panel-setup', {})

  const member = computed(() => auth.status?.memberId ?? null)
  const record = computed(
    () => (member.value !== null && records.value[member.value]) || EMPTY_SETUP_RECORD,
  )
  // Yüklenirken ve hatada karar verilmez: paket bilgisi gelmeden salt okunurluk bilinmez.
  const ready = computed(
    () =>
      auth.statusState === 'ready' &&
      auth.usage !== null &&
      member.value !== null &&
      companyData.isSuccess.value,
  )
  const data = computed<SetupData>(() => ({
    pleatTypes: companyData.data.value?.pleatTypes ?? [],
    allowanceCm: companyData.data.value?.settings.fabricAllowanceCm ?? null,
    fabrics: companyData.data.value?.fabrics ?? [],
    jobCount: companyData.data.value?.orders.length ?? 0,
  }))
  const card = computed(() => startCardState(data.value))
  const gate = computed(() => ({
    ready: ready.value,
    readOnly: !canWrite.value,
    record: record.value,
  }))
  const shouldOpen = computed(() => shouldOpenSetup({ ...gate.value, data: data.value }))
  const cardVisible = computed(() => isStartCardVisible({ ...gate.value, card: card.value }))

  function patch(change: Partial<SetupRecord>): void {
    if (member.value === null) return
    records.value = { ...records.value, [member.value]: { ...record.value, ...change } }
  }

  // Kart bir kez eksik görüldüyse bitince "Kurulum tamam" denir.
  watch(
    () => cardVisible.value && !card.value.allDone && !record.value.cardSeen,
    (unseen) => {
      if (unseen) patch({ cardSeen: true })
    },
    { immediate: true },
  )

  return {
    ready,
    canWrite,
    shouldOpen,
    card,
    cardVisible,
    dismiss: () => patch({ dismissed: true }),
    closeCard: () => patch({ cardClosed: true }),
  }
}
