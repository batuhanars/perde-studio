/** Başlangıç adımları ilk müşteri eklenene kadar görünür (ana sayfa ve sade görünümün Bugün'ü). */
export function useWelcomeSteps() {
  const auth = useAuthStore()
  const companyData = useCompanyData()
  return computed(
    () =>
      auth.status?.active === true &&
      auth.usage?.status === 'active' &&
      companyData.data.value?.customers.length === 0,
  )
}
