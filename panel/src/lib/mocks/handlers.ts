import type {
  AccountStatus,
  AccountUsage,
  AuthUser,
  LoginRequest,
  SignUpRequest,
} from '@/types/api'
import { ApiError } from '@/lib/errors'
import { delay } from './delay'
import { applyCompanyStatus, applyCompanyUsage } from './billing'

interface MockAccount {
  password: string
  user: AuthUser
  status: AccountStatus | null
  usage: AccountUsage | null
}

function daysFromNow(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

const ACCOUNTS: Record<string, MockAccount> = {
  'demo@perdestudio.test': {
    password: 'demo1234',
    user: { id: 'mock-user-1', email: 'demo@perdestudio.test', hasSignupData: false },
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
    usage: {
      planCode: 'paid',
      ordersCreated: 12,
      orderLimit: null,
      subscriptionEndsOn: daysFromNow(23),
    },
  },
  'ucretsiz@perdestudio.test': {
    password: 'demo1234',
    user: { id: 'mock-user-4', email: 'ucretsiz@perdestudio.test', hasSignupData: false },
    status: freeStatus('mock-user-4', 'Elif Demir', 'Demir Perde'),
    usage: {
      planCode: 'free',
      ordersCreated: 2,
      orderLimit: 3,
      subscriptionEndsOn: daysFromNow(-1),
    },
  },
  'bitiyor@perdestudio.test': paidAccount(
    'mock-user-5',
    'bitiyor@perdestudio.test',
    'Can Bitiyor',
    'mock-company-bitiyor',
    'Bitiyor Dekor',
    5,
    'monthly',
  ),
  'deneme@perdestudio.test': paidAccount(
    'mock-user-6',
    'deneme@perdestudio.test',
    'Deniz Deneme',
    'mock-company-deneme',
    'Deneme Tekstil',
    0,
    'trial',
  ),
  'bekleyen@perdestudio.test': freeAccount(
    'mock-user-7',
    'bekleyen@perdestudio.test',
    'Mehmet Kaya',
    'mock-company-bekleyen',
    'Kaya Tekstil',
  ),
  'yonetici@perdestudio.test': {
    password: 'demo1234',
    user: { id: 'mock-admin-1', email: 'yonetici@perdestudio.test', hasSignupData: false },
    status: null,
    usage: null,
  },
  'yonetici-firmali@perdestudio.test': paidAccount(
    'mock-admin-2',
    'yonetici-firmali@perdestudio.test',
    'Yönetici Kişi',
    'mock-company-yonetici',
    'Perde Studio Mağaza',
    2000,
    'paid',
  ),
  'pasif@perdestudio.test': {
    password: 'demo1234',
    user: { id: 'mock-user-2', email: 'pasif@perdestudio.test', hasSignupData: false },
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
    usage: {
      planCode: 'free',
      ordersCreated: 3,
      orderLimit: 3,
      subscriptionEndsOn: daysFromNow(-9),
    },
  },
  'firmasiz@perdestudio.test': {
    password: 'demo1234',
    user: { id: 'mock-user-3', email: 'firmasiz@perdestudio.test', hasSignupData: false },
    status: null,
    usage: null,
  },
}

function paidAccount(
  userId: string,
  email: string,
  fullName: string,
  companyId: string,
  companyName: string,
  endsInDays: number,
  planCode: AccountUsage['planCode'],
): MockAccount {
  const endsOn = daysFromNow(endsInDays)
  return {
    password: 'demo1234',
    user: { id: userId, email, hasSignupData: false },
    status: {
      memberId: userId,
      fullName,
      role: 'owner',
      active: true,
      companyId,
      companyName,
      subscriptionEndsOn: endsOn,
      serverNow: new Date().toISOString(),
    },
    usage: { planCode, ordersCreated: 0, orderLimit: null, subscriptionEndsOn: endsOn },
  }
}

function freeAccount(
  userId: string,
  email: string,
  fullName: string,
  companyId: string,
  companyName: string,
): MockAccount {
  return {
    password: 'demo1234',
    user: { id: userId, email, hasSignupData: false },
    status: { ...freeStatus(userId, fullName, companyName), companyId },
    usage: {
      planCode: 'free',
      ordersCreated: 3,
      orderLimit: 3,
      subscriptionEndsOn: daysFromNow(-1),
    },
  }
}

/** Ücretsiz paket: abonelik dün bitti, kişi aktif. */
function freeStatus(memberId: string, fullName: string, companyName: string): AccountStatus {
  return {
    memberId,
    fullName,
    role: 'owner',
    active: true,
    companyId: `mock-company-${memberId}`,
    companyName,
    subscriptionEndsOn: daysFromNow(-1),
    serverNow: new Date().toISOString(),
  }
}

const NETWORK_FAIL_EMAIL = 'ag@perdestudio.test'
const RATE_LIMIT_EMAIL = 'cok@perdestudio.test'
const MOCK_SESSION_KEY = 'panel-mock-session'
const MOCK_SIGNUPS_KEY = 'panel-mock-signups'
const signedOutListeners = new Set<() => void>()

function readSessionEmail(): string | null {
  return localStorage.getItem(MOCK_SESSION_KEY)
}

// ── Kayıt (localStorage'da tutulan sahte hesaplar) ──────────────────────────

interface MockSignup {
  password: string
  userId: string
  confirmed: boolean
  /** Sunucudaki `complete_signup` çağrıldı (firma açıldı). */
  companyCreated: boolean
  data: SignUpRequest
}

interface SignupStore {
  accounts: Record<string, MockSignup>
  /** Doğrulama bağlantısının hedefi: en son kayıt olan adres. */
  last: string | null
}

function readSignups(): SignupStore {
  const raw = localStorage.getItem(MOCK_SIGNUPS_KEY)
  return raw ? (JSON.parse(raw) as SignupStore) : { accounts: {}, last: null }
}

function writeSignups(store: SignupStore): void {
  localStorage.setItem(MOCK_SIGNUPS_KEY, JSON.stringify(store))
}

function signupUser(email: string, signup: MockSignup): AuthUser {
  return { id: signup.userId, email, hasSignupData: true }
}

/** Sihirbazla kaydolan hesabın durumu: firma `complete_signup`'tan sonra vardır. */
function signupStatus(signup: MockSignup): AccountStatus | null {
  if (!signup.companyCreated) return null
  return freeStatus(signup.userId, signup.data.fullName.trim(), signup.data.companyName.trim())
}

function signupUsage(): AccountUsage {
  return { planCode: 'free', ordersCreated: 0, orderLimit: 3, subscriptionEndsOn: daysFromNow(-1) }
}

/** Oturumdaki adresin hesabı: sabit ya da sihirbazla kaydolan. */
function findAccount(email: string): MockAccount | null {
  const fixed = ACCOUNTS[email]
  if (fixed) return fixed
  const signup = readSignups().accounts[email]
  if (!signup?.confirmed) return null
  return {
    password: signup.password,
    user: signupUser(email, signup),
    status: signupStatus(signup),
    usage: signup.companyCreated ? signupUsage() : null,
  }
}

export async function mockGetUser(): Promise<AuthUser | null> {
  await delay(150)
  const email = readSessionEmail()
  return email ? (findAccount(email)?.user ?? null) : null
}

export async function mockSignIn(payload: LoginRequest): Promise<AuthUser> {
  await delay()
  if (payload.email === NETWORK_FAIL_EMAIL) throw new ApiError('network')
  const signup = readSignups().accounts[payload.email]
  if (signup && signup.password === payload.password && !signup.confirmed) {
    throw new ApiError('email_not_confirmed')
  }
  const account = findAccount(payload.email)
  if (!account || account.password !== payload.password) throw new ApiError('invalid_credentials')
  localStorage.setItem(MOCK_SESSION_KEY, payload.email)
  return account.user
}

export async function mockSignUp(payload: SignUpRequest): Promise<void> {
  await delay()
  if (payload.email === NETWORK_FAIL_EMAIL) throw new ApiError('network')
  if (payload.email === RATE_LIMIT_EMAIL) throw new ApiError('rate_limited')
  const store = readSignups()
  store.accounts[payload.email] = {
    password: payload.password,
    userId: `mock-signup-${Date.now()}`,
    confirmed: false,
    companyCreated: false,
    data: payload,
  }
  store.last = payload.email
  writeSignups(store)
}

let resendCount = 0

export async function mockResendSignupEmail(email: string): Promise<void> {
  await delay()
  if (email === NETWORK_FAIL_EMAIL) throw new ApiError('network')
  // Her üçüncü gönderim hız sınırına takılır (sayaç ekranını denemek için).
  resendCount += 1
  if (email === RATE_LIMIT_EMAIL || resendCount % 3 === 0) throw new ApiError('rate_limited')
}

const VERIFY_EXPIRED_TOKEN = 'gecersiz'
const VERIFY_NETWORK_TOKEN = 'ag'
const VERIFY_COMPLETE_FAILS_TOKEN = 'tamamlama-hatasi'
let completeFailsOnce = false

/** Bağlantıdaki jeton: `gecersiz` süresi dolmuş, `ag` ağ hatası, `tamamlama-hatasi` doğrular ama firma açılamaz. */
export async function mockVerifySignup(tokenHash: string): Promise<void> {
  await delay()
  if (tokenHash === VERIFY_EXPIRED_TOKEN) throw new ApiError('link_expired')
  if (tokenHash === VERIFY_NETWORK_TOKEN) throw new ApiError('network')
  const store = readSignups()
  const email = store.last
  if (!email || !store.accounts[email]) throw new ApiError('link_expired')
  store.accounts[email].confirmed = true
  writeSignups(store)
  localStorage.setItem(MOCK_SESSION_KEY, email)
  completeFailsOnce = tokenHash === VERIFY_COMPLETE_FAILS_TOKEN
}

export async function mockCompleteSignup(): Promise<string> {
  await delay(250)
  if (completeFailsOnce) {
    completeFailsOnce = false
    throw new ApiError('network')
  }
  const email = readSessionEmail()
  const store = readSignups()
  const signup = email ? store.accounts[email] : undefined
  if (!email || !signup) throw new ApiError('signup_incomplete')
  signup.companyCreated = true
  writeSignups(store)
  return `mock-company-${signup.userId}`
}

export async function mockAccountUsage(): Promise<AccountUsage | null> {
  await delay(150)
  const email = readSessionEmail()
  return email ? applyCompanyUsage(email, findAccount(email)?.usage ?? null) : null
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
  return email ? applyCompanyStatus(email, findAccount(email)?.status ?? null) : null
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
