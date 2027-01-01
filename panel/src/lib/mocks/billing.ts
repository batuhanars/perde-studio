import type { DeletionRequest, AccountStatus, AccountUsage, PlanInfo } from '@/types/api'
import { ApiError } from '@/lib/errors'
import { buildUsage } from '@/lib/account-state'
import { addDays, istanbulToday } from '@/lib/dates'
import { delay } from './delay'
import {
  ACCOUNT_COMPANIES,
  STAFF_EMAILS,
  seedBillingState,
  type MockBillingState,
  type MockCompany,
} from './billing-seed'

const STATE_KEY = 'panel-mock-billing'
const SESSION_KEY = 'panel-mock-session'

// ── Durum (localStorage: sayfa yenilenince kalır) ───────────────────────────

export function readState(): MockBillingState {
  const raw = localStorage.getItem(STATE_KEY)
  if (!raw) return seedBillingState()
  const state = JSON.parse(raw) as MockBillingState
  // Eski kayıtlı durumda silme alanları yok.
  return {
    ...state,
    deletions: state.deletions ?? [],
    deletedCompanies: state.deletedCompanies ?? [],
  }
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
  return buildUsage(company.planCode, company.ordersCreated, company.endsOn)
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

export async function mockIsFirstHundred(): Promise<boolean> {
  await delay(200)
  return currentCompany(readState())?.isFirstHundred === true
}

// ── Firma: hesap silme talebi ───────────────────────────────────────────────

const DELETION_WAIT_DAYS = 30

export async function mockDeletionCurrent(): Promise<DeletionRequest | null> {
  await delay(200)
  const state = readState()
  const company = currentCompany(state)
  const found = state.deletions.find((d) => d.companyId === company?.id && d.status === 'pending')
  return found
    ? {
        id: found.id,
        status: 'pending',
        requestedAt: found.requestedAt,
        deleteAfter: found.deleteAfter,
      }
    : null
}

function requireOwner(state: MockBillingState): MockCompany {
  const email = sessionEmail()
  const company = currentCompany(state)
  if (!company || (email && STAFF_EMAILS.has(email))) throw new ApiError('forbidden')
  return company
}

export async function mockDeletionRequest(): Promise<void> {
  await delay(300)
  const state = readState()
  const company = requireOwner(state)
  if (state.deletions.some((d) => d.companyId === company.id && d.status === 'pending')) {
    throw new ApiError('pending_exists')
  }
  state.deletions.push({
    id: newId('d'),
    companyId: company.id,
    companyName: company.name,
    ownerName: company.ownerName,
    ownerEmail: company.ownerEmail,
    requestedAt: new Date().toISOString(),
    deleteAfter: addDays(istanbulToday(), DELETION_WAIT_DAYS),
    status: 'pending',
    completedAt: null,
  })
  writeState(state)
}

export async function mockDeletionCancel(): Promise<void> {
  await delay(250)
  const state = readState()
  const company = requireOwner(state)
  const found = state.deletions.find((d) => d.companyId === company.id && d.status === 'pending')
  if (!found) throw new ApiError('not_found')
  found.status = 'cancelled'
  writeState(state)
}
