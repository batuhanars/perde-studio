import type { AccountStatus, AuthUser, LoginRequest } from '@/types/api'
import { api } from '@/lib/api'
import { isAccountActive } from '@/lib/account'

export type StatusState = 'idle' | 'loading' | 'ready' | 'error'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  const status = ref<AccountStatus | null>(null)
  const statusState = ref<StatusState>('idle')

  const isAuthenticated = computed(() => user.value !== null)
  const isActive = computed(() => (status.value ? isAccountActive(status.value) : false))

  function reset(): void {
    user.value = null
    status.value = null
    statusState.value = 'idle'
  }

  async function loadStatus(): Promise<void> {
    statusState.value = 'loading'
    try {
      status.value = await api.account.status()
      statusState.value = 'ready'
    } catch {
      statusState.value = 'error'
    }
  }

  /** Kayıtlı oturum varsa kullanıcıyı ve hesap durumunu yükler (sayfa yenilemesi). */
  async function restoreSession(): Promise<void> {
    try {
      user.value = await api.auth.getUser()
    } catch {
      user.value = null
    }
    if (user.value) await loadStatus()
  }

  async function login(payload: LoginRequest): Promise<void> {
    user.value = await api.auth.signIn(payload)
    await loadStatus()
  }

  async function logout(): Promise<void> {
    reset()
    await api.auth.signOut()
  }

  return {
    user,
    status,
    statusState,
    isAuthenticated,
    isActive,
    restoreSession,
    loadStatus,
    login,
    logout,
    reset,
  }
})
