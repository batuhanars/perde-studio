import type {
  AccountStatus,
  AccountUsage,
  BillingInfo,
  PaymentNotice,
  PlanCode,
  PlanInfo,
} from '@/types/api'
import { ApiError } from '@/lib/errors'
import { MAX_AMOUNT } from '@/lib/money'
import { delay } from './delay'
import {
  ACCOUNT_COMPANIES,
  STAFF_EMAILS,
  seedBillingState,
  type MockBillingState,
  type MockCompany,
  type MockNotice,
} from './billing-seed'

const STATE_KEY = 'panel-mock-billing'
const SESSION_KEY = 'panel-mock-session'
const MAX_NOTE_LENGTH = 200

// ── Durum (localStorage: sayfa yenilenince kalır) ───────────────────────────

export function readState(): MockBillingState {
  const raw = localStorage.getItem(STATE_KEY)
  return raw ? (JSON.parse(raw) as MockBillingState) : seedBillingState()
}

export function writeState(state: MockBillingState): void {
  localStorage.setItem(STATE_KEY, JSON.stringify(state))
}

export function sessionEmail(): string | null {
  return localStorage.getItem(SESSION_KEY)
}

function currentCompany(state: MockBillingState): MockCompany | null {
  const email = sessionEmail()
  const id = email ? ACCOUNT_COMPANIES[email] : undefined
  return state.companies.find((c) => c.id === id) ?? null
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`
}

// ── Hesap durumuna yansıma (handlers.ts kullanır) ───────────────────────────

/** Kayıtlı mock firma varsa paket ve bitişi onun durumundan alır. */
export function applyCompanyUsage(email: string, base: AccountUsage | null): AccountUsage | null {
  const id = ACCOUNT_COMPANIES[email]
  const company = id ? readState().companies.find((c) => c.id === id) : undefined
  if (!base || !company) return base
  return {
    planCode: company.planCode,
    ordersCreated: company.ordersCreated,
    orderLimit:
      company.planCode === 'free'
        ? (readState().plans.find((p) => p.code === 'free')?.orderLimit ?? null)
        : null,
    subscriptionEndsOn: company.endsOn,
  }
}

export function applyCompanyStatus(
  email: string,
  base: AccountStatus | null,
): AccountStatus | null {
  const id = ACCOUNT_COMPANIES[email]
  const company = id ? readState().companies.find((c) => c.id === id) : undefined
  if (!base || !company) return base
  return { ...base, subscriptionEndsOn: company.endsOn }
}

// ── Paketler ────────────────────────────────────────────────────────────────

function toPlanInfo(p: MockBillingState['plans'][number]): PlanInfo {
  const { active: _active, ...info } = p
  return info
}

export async function mockPlans(): Promise<PlanInfo[]> {
  await delay(250)
  return readState()
    .plans.filter((p) => p.active)
    .map(toPlanInfo)
}

// ── Firma: ödeme bildirimi ──────────────────────────────────────────────────

export async function mockBillingInfo(): Promise<BillingInfo> {
  await delay(200)
  const state = readState()
  return {
    accountHolder: state.settings.accountHolder,
    bankName: state.settings.bankName,
    iban: state.settings.iban,
    paymentReference: currentCompany(state)?.reference ?? null,
  }
}

function toPaymentNotice(n: MockNotice): PaymentNotice {
  const { companyId: _companyId, ...rest } = n
  return rest
}

export async function mockMyPayments(): Promise<PaymentNotice[]> {
  await delay(200)
  const state = readState()
  const company = currentCompany(state)
  return state.notices
    .filter((n) => n.companyId === company?.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(toPaymentNotice)
}

export async function mockReportPayment(
  planCode: PlanCode,
  amount: number,
  note: string | null,
): Promise<string> {
  await delay(300)
  const email = sessionEmail()
  const state = readState()
  const company = currentCompany(state)
  if (!company || (email && STAFF_EMAILS.has(email))) throw new ApiError('forbidden')
  if (!(amount > 0) || amount > MAX_AMOUNT) throw new ApiError('invalid_amount')
  const trimmed = note?.trim() || null
  if (trimmed && trimmed.length > MAX_NOTE_LENGTH) throw new ApiError('invalid_input')
  const plan = state.plans.find((p) => p.code === planCode)
  if (!plan || !plan.active || plan.priceTry <= 0) throw new ApiError('plan_unavailable')
  if (state.settings.iban === '') throw new ApiError('billing_not_ready')
  if (state.notices.some((n) => n.companyId === company.id && n.status === 'pending')) {
    throw new ApiError('pending_exists')
  }
  const id = newId('n')
  state.notices.push({
    id,
    companyId: company.id,
    planCode,
    amountTry: amount,
    planPriceTry: plan.priceTry,
    note: trimmed,
    status: 'pending',
    createdAt: new Date().toISOString(),
    decidedAt: null,
    decisionNote: null,
  })
  writeState(state)
  return id
}

export async function mockCancelPayment(id: string): Promise<void> {
  await delay(250)
  const state = readState()
  const company = currentCompany(state)
  const notice = state.notices.find((n) => n.id === id && n.companyId === company?.id)
  if (!notice || notice.status !== 'pending') throw new ApiError('not_pending')
  notice.status = 'cancelled'
  notice.decidedAt = new Date().toISOString()
  writeState(state)
}
