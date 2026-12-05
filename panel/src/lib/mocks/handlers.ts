import type { AccountStatus, AuthUser, LoginRequest } from '@/types/api'
import { ApiError } from '@/lib/errors'
import { delay } from './delay'

interface MockAccount {
  password: string
  user: AuthUser
  status: AccountStatus | null
}

function daysFromNow(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

const ACCOUNTS: Record<string, MockAccount> = {
  'demo@perdestudio.test': {
    password: 'demo1234',
    user: { id: 'mock-user-1', email: 'demo@perdestudio.test' },
    status: {
      memberId: 'mock-user-1',
      fullName: 'Ayşe Yılmaz',
      role: 'owner',
      active: true,
      companyId: 'mock-company-1',
      companyName: 'Yılmaz Perde Evi',
      subscriptionEndsOn: daysFromNow(23),
      serverNow: new Date().toISOString(),
    },
  },
  'pasif@perdestudio.test': {
    password: 'demo1234',
    user: { id: 'mock-user-2', email: 'pasif@perdestudio.test' },
    status: {
      memberId: 'mock-user-2',
      fullName: 'Mehmet Kaya',
      role: 'staff',
      active: false,
      companyId: 'mock-company-1',
      companyName: 'Yılmaz Perde Evi',
      subscriptionEndsOn: daysFromNow(-9),
      serverNow: new Date().toISOString(),
    },
  },
  'firmasiz@perdestudio.test': {
    password: 'demo1234',
    user: { id: 'mock-user-3', email: 'firmasiz@perdestudio.test' },
    status: null,
  },
}

const NETWORK_FAIL_EMAIL = 'ag@perdestudio.test'
const MOCK_SESSION_KEY = 'panel-mock-session'
const signedOutListeners = new Set<() => void>()

function readSessionEmail(): string | null {
  return localStorage.getItem(MOCK_SESSION_KEY)
}

export async function mockGetUser(): Promise<AuthUser | null> {
  await delay(150)
  const email = readSessionEmail()
  return email ? (ACCOUNTS[email]?.user ?? null) : null
}

export async function mockSignIn(payload: LoginRequest): Promise<AuthUser> {
  await delay()
  if (payload.email === NETWORK_FAIL_EMAIL) throw new ApiError('network')
  const account = ACCOUNTS[payload.email]
  if (!account || account.password !== payload.password) throw new ApiError('invalid_credentials')
  localStorage.setItem(MOCK_SESSION_KEY, payload.email)
  return account.user
}

export async function mockSignOut(): Promise<void> {
  localStorage.removeItem(MOCK_SESSION_KEY)
  signedOutListeners.forEach((cb) => cb())
}

export function mockOnSignedOut(callback: () => void): () => void {
  signedOutListeners.add(callback)
  return () => signedOutListeners.delete(callback)
}

export async function mockAccountStatus(): Promise<AccountStatus | null> {
  await delay(250)
  const email = readSessionEmail()
  return email ? (ACCOUNTS[email]?.status ?? null) : null
}

const RESET_NETWORK_FAIL_EMAIL = NETWORK_FAIL_EMAIL
const RESET_RATE_LIMIT_EMAIL = 'cok@perdestudio.test'
const RESET_EXPIRED_TOKEN = 'gecersiz'
const RESET_SAME_PASSWORD_TOKEN = 'ayni'

/** Her adres için başarı döner (kayıtlı olup olmadığı belli edilmez). */
export async function mockRequestPasswordReset(email: string): Promise<void> {
  await delay()
  if (email === RESET_NETWORK_FAIL_EMAIL) throw new ApiError('network')
  if (email === RESET_RATE_LIMIT_EMAIL) throw new ApiError('rate_limited')
}

let mockSamePasswordShown = false

export async function mockResetPassword(tokenHash: string, _newPassword: string): Promise<void> {
  await delay()
  if (tokenHash === RESET_EXPIRED_TOKEN) throw new ApiError('link_expired')
  // `ayni`: ilk basışta same_password, ikinci basışta başarı (jeton ilk basışta harcanır)
  if (tokenHash === RESET_SAME_PASSWORD_TOKEN && !mockSamePasswordShown) {
    mockSamePasswordShown = true
    throw new ApiError('same_password')
  }
  mockSamePasswordShown = false
  await mockSignOut()
}

export async function mockCancelPasswordReset(): Promise<void> {
  mockSamePasswordShown = false
}
