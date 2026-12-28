import type { AccountStatus, AccountUsage, AuthUser, LoginRequest } from '@/types/api'
import { api } from '@/lib/api'
import { isAccountActive } from '@/lib/account'
import { classifyError } from '@/lib/errors'
import { queryClient } from '@/lib/query-client'
import { releaseDeviceOnSignOut } from '@/lib/pushDevice'
import { clearLegacyEditBackups } from '@/lib/editBackupStorage'
import { clearMeasureDrafts } from '@/lib/measureDrafts'

export type StatusState = 'idle' | 'loading' | 'ready' | 'error'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  const status = ref<AccountStatus | null>(null)
  const usage = ref<AccountUsage | null>(null)
  const statusState = ref<StatusState>('idle')
  /** Girişte bir kez okunur; yalnız arayüz kolaylığı, asıl koruma sunucuda. */
  const isSystemAdmin = ref(false)
  /** Parola doğru, ikinci adımın kodu bekleniyor: kişi henüz girmiş sayılmaz. */
  const codePending = ref(false)

  const isAuthenticated = computed(() => user.value !== null)
  /** Firması olmayan sistem yöneticisi: firma modülleri ona gösterilmez. */
  const isCompanylessAdmin = computed(
    () => isSystemAdmin.value && statusState.value === 'ready' && status.value === null,
  )
  const isActive = computed(() => (status.value ? isAccountActive(status.value) : false))

  function reset(): void {
    // Başka hesabın firma verisi ekranda kalamaz (Web S2 §2b).
    queryClient.removeQueries({ queryKey: ['company-data'] })
    queryClient.removeQueries({ queryKey: ['notifications'] })
    queryClient.removeQueries({ queryKey: ['support'] })
    queryClient.removeQueries({ queryKey: ['calendar'] })
    queryClient.removeQueries({ queryKey: ['billing'] })
    queryClient.removeQueries({ queryKey: ['admin', 'support'] })
    queryClient.removeQueries({ queryKey: ['admin', 'logs'] })
    user.value = null
    status.value = null
    usage.value = null
    isSystemAdmin.value = false
    codePending.value = false
    statusState.value = 'idle'
  }

  /**
   * Firması olmayan ama kayıt verisi taşıyan kullanıcı (doğrulamadan sonra sekmeyi kapatmış)
   * için firmayı açar. Kayıt verisi eksikse sessizce geçer: kişi W1'deki gibi firmasız kalır.
   */
  async function completeSignupIfNeeded(): Promise<AccountStatus | null> {
    try {
      await api.account.completeSignup()
    } catch (err) {
      if (classifyError(err) !== 'signup_incomplete') throw err
      return null
    }
    return api.account.status()
  }

  async function loadStatus(): Promise<void> {
    statusState.value = 'loading'
    // Yönetici denetimi yardımcıdır: alınamazsa kişi yönetici sayılmaz. Açılış uzamasın diye durumla birlikte istenir.
    const systemAdmin = api.admin.isSystemAdmin().catch(() => false)
    try {
      let next = await api.account.status()
      if (!next && user.value?.hasSignupData) next = await completeSignupIfNeeded()
      status.value = next
      // Paket bilgisi yardımcıdır: alınamazsa Ana sayfa yine açılır.
      usage.value = next ? await api.account.usage().catch(() => null) : null
      isSystemAdmin.value = await systemAdmin
      statusState.value = 'ready'
    } catch {
      statusState.value = 'error'
    }
  }

  /** Hesabım'daki "Tekrar dene": yalnız paket bilgisini yeniden okur. */
  async function reloadUsage(): Promise<void> {
    usage.value = await api.account.usage().catch(() => null)
  }

  /** E-posta doğrulamasından sonra: yeni oturumu alır, firmayı açar, durumu yükler. */
  async function adoptSession(): Promise<void> {
    try {
      user.value = await api.auth.getUser()
    } catch {
      user.value = null
    }
    if (user.value) await loadStatus()
  }

  /** Kayıtlı oturum varsa kullanıcıyı ve hesap durumunu yükler (sayfa yenilemesi). */
  async function restoreSession(): Promise<void> {
    try {
      const stored = await api.auth.getUser()
      codePending.value = stored !== null && (await api.secondStep.isPending())
      user.value = codePending.value ? null : stored
    } catch {
      user.value = null
    }
    if (user.value) await loadStatus()
  }

  async function login(payload: LoginRequest, captchaToken?: string): Promise<void> {
    const signedIn = await api.auth.signIn(payload, captchaToken)
    codePending.value = await api.secondStep.isPending()
    if (!codePending.value) await enter(signedIn)
  }

  /** İkinci adım: kod doğruysa giriş tamamlanır. */
  async function submitCode(code: string): Promise<void> {
    await api.secondStep.verify(code)
    const signedIn = await api.auth.getUser()
    if (signedIn) await enter(signedIn)
    codePending.value = false
  }

  async function enter(signedIn: AuthUser): Promise<void> {
    user.value = signedIn
    // Beklenmez: kayıt hatası girişi ne engeller ne yavaşlatır.
    void api.logs.signIn()
    await loadStatus()
  }

  /** Kod adımından vazgeçme: yarım oturum bu cihazdan silinir. */
  async function cancelCode(): Promise<void> {
    reset()
    await api.auth.signOut()
  }

  async function logout(): Promise<void> {
    clearLegacyEditBackups()
    clearMeasureDrafts()
    // Oturum kapanmadan: sunucudaki kaydı yalnız sahibi silebilir.
    await releaseDeviceOnSignOut()
    reset()
    await api.auth.signOut()
  }

  return {
    user,
    status,
    usage,
    statusState,
    isSystemAdmin,
    codePending,
    isCompanylessAdmin,
    isAuthenticated,
    isActive,
    restoreSession,
    loadStatus,
    reloadUsage,
    adoptSession,
    login,
    submitCode,
    cancelCode,
    logout,
    reset,
  }
})
