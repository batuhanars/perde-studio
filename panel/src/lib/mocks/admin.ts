import type {
  AdminCompanyDevice,
  AdminDeletedCompany,
  AdminDeletionRequest,
  AdminCompanyDetail,
  AdminCompanyRow,
  AdminPaymentNotice,
  AdminPlan,
  BillingSettingsInput,
  PaymentStatus,
  PlanUpdateInput,
} from '@/types/api'
import { accountState, buildUsage } from '@/lib/account-state'
import { extendedEndsOn, istanbulToday } from '@/lib/dates'
import { ApiError } from '@/lib/errors'
import { delay } from './delay'
import { ADMIN_EMAILS, type MockBillingState, type MockCompany } from './billing-seed'
import { newId, readState, sessionEmail, writeState } from './billing'

const MAX_TRIAL_DAYS = 365
const MAX_TRIAL_PLAN_DAYS = 90
const IBAN_PATTERN = /^TR\d{24}$/

function requireAdmin(): MockBillingState {
  const email = sessionEmail()
  if (!email || !ADMIN_EMAILS.has(email)) throw new ApiError('forbidden')
  return readState()
}

function digits(value: string): string {
  return value.replace(/\D/g, '')
}

export async function mockIsSystemAdmin(): Promise<boolean> {
  await delay(100)
  const email = sessionEmail()
  return email !== null && ADMIN_EMAILS.has(email)
}

export async function mockNotices(status: PaymentStatus | 'all'): Promise<AdminPaymentNotice[]> {
  await delay(250)
  const state = requireAdmin()
  return state.notices
    .filter((n) => status === 'all' || n.status === status)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((n) => {
      const company = state.companies.find((c) => c.id === n.companyId)!
      const plan = state.plans.find((p) => p.code === n.planCode)!
      return {
        id: n.id,
        companyId: n.companyId,
        companyName: company.name,
        paymentReference: company.reference,
        planCode: n.planCode,
        planName: plan.name,
        amountTry: n.amountTry,
        planPriceTry: n.planPriceTry,
        note: n.note,
        status: n.status,
        createdAt: n.createdAt,
        decidedAt: n.decidedAt,
        decisionNote: n.decisionNote,
        currentEndsOn: company.endsOn,
        newEndsOn:
          n.status === 'pending' ? extendedEndsOn(company.endsOn, plan.durationDays ?? 0) : null,
      }
    })
}

function applyExtension(
  state: MockBillingState,
  company: MockCompany,
  days: number,
  change: {
    kind: 'payment' | 'trial'
    planCode: PlanUpdateInput['code'] | null
    note: string | null
  },
): string {
  const newEnds = extendedEndsOn(company.endsOn, days)
  state.changes.push({
    id: newId('c'),
    companyId: company.id,
    kind: change.kind,
    planCode: change.planCode,
    days,
    oldEndsOn: company.endsOn,
    newEndsOn: newEnds,
    note: change.note,
    createdAt: new Date().toISOString(),
  })
  company.endsOn = newEnds
  company.planCode =
    change.kind === 'payment' && (change.planCode === 'monthly' || change.planCode === 'yearly')
      ? change.planCode
      : 'trial'
  return newEnds
}

export async function mockApprove(id: string): Promise<string> {
  await delay(300)
  const state = requireAdmin()
  const notice = state.notices.find((n) => n.id === id)
  if (!notice) throw new ApiError('not_found')
  if (notice.status !== 'pending') throw new ApiError('not_pending')
  const company = state.companies.find((c) => c.id === notice.companyId)!
  const plan = state.plans.find((p) => p.code === notice.planCode)!
  const newEnds = applyExtension(state, company, plan.durationDays ?? 0, {
    kind: 'payment',
    planCode: notice.planCode,
    note: null,
  })
  notice.status = 'approved'
  notice.decidedAt = new Date().toISOString()
  writeState(state)
  return newEnds
}

export async function mockReject(id: string, note: string): Promise<void> {
  await delay(300)
  const state = requireAdmin()
  const trimmed = note.trim()
  if (!trimmed || trimmed.length > 500) throw new ApiError('invalid_input')
  const notice = state.notices.find((n) => n.id === id)
  if (!notice) throw new ApiError('not_found')
  if (notice.status !== 'pending') throw new ApiError('not_pending')
  notice.status = 'rejected'
  notice.decidedAt = new Date().toISOString()
  notice.decisionNote = trimmed
  writeState(state)
}

export async function mockCompanies(search: string): Promise<AdminCompanyRow[]> {
  await delay(250)
  const state = requireAdmin()
  const q = search.trim().toLowerCase()
  const qDigits = digits(search)
  const phoneCount = new Map<string, number>()
  for (const c of state.companies) {
    const key = digits(c.ownerPhone)
    phoneCount.set(key, (phoneCount.get(key) ?? 0) + 1)
  }
  return state.companies
    .filter(
      (c) =>
        q === '' ||
        c.name.toLowerCase().includes(q) ||
        c.ownerEmail.toLowerCase().includes(q) ||
        c.reference.toLowerCase().includes(q) ||
        (qDigits !== '' && digits(c.ownerPhone).includes(qDigits)),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((c) => ({
      id: c.id,
      name: c.name,
      city: c.city,
      ownerName: c.ownerName,
      ownerEmail: c.ownerEmail,
      ownerPhone: c.ownerPhone,
      paymentReference: c.reference,
      planCode: buildUsage(c.planCode, 0, c.endsOn).planCode,
      status: accountState(c.endsOn),
      subscriptionEndsOn: c.endsOn,
      ordersCreated: c.ordersCreated,
      createdAt: c.createdAt,
      samePhone: (phoneCount.get(digits(c.ownerPhone)) ?? 0) > 1,
      isTest: c.isTest === true,
      isFirstHundred: c.isFirstHundred === true,
    }))
}

export async function mockDeletions(status: 'pending' | 'all'): Promise<AdminDeletionRequest[]> {
  await delay(250)
  const state = requireAdmin()
  const today = istanbulToday()
  return state.deletions
    .filter((d) => status === 'all' || d.status === 'pending')
    .sort((x, y) => y.requestedAt.localeCompare(x.requestedAt))
    .map((d) => ({
      ...d,
      canDelete: d.status === 'pending' && d.deleteAfter <= today,
    }))
}

export async function mockCompleteDeletion(id: string): Promise<void> {
  await delay(400)
  const state = requireAdmin()
  const found = state.deletions.find((d) => d.id === id)
  if (!found) throw new ApiError('not_found')
  if (found.status !== 'pending') throw new ApiError('not_pending')
  if (found.deleteAfter > istanbulToday()) throw new ApiError('too_early')
  const company = state.companies.find((c) => c.id === found.companyId)
  state.companies = state.companies.filter((c) => c.id !== found.companyId)
  state.deletedCompanies.push({
    id: found.companyId,
    name: company?.name ?? found.companyName,
    reference: company?.reference ?? '',
    deletedAt: new Date().toISOString(),
  })
  found.status = 'completed'
  found.completedAt = new Date().toISOString()
  writeState(state)
}

export async function mockDeletedCompanies(): Promise<AdminDeletedCompany[]> {
  await delay(250)
  return [...requireAdmin().deletedCompanies]
    .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
    .map((c) => ({ id: c.id, name: c.name, paymentReference: c.reference, deletedAt: c.deletedAt }))
}

export async function mockCompany(id: string): Promise<AdminCompanyDetail> {
  await delay(250)
  const state = requireAdmin()
  const c = state.companies.find((x) => x.id === id)
  if (!c) throw new ApiError('not_found')
  const byNewest = <T extends { createdAt: string }>(rows: T[]) =>
    [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return {
    id: c.id,
    name: c.name,
    city: c.city,
    phone: c.phone,
    paymentReference: c.reference,
    planCode: buildUsage(c.planCode, 0, c.endsOn).planCode,
    status: accountState(c.endsOn),
    subscriptionEndsOn: c.endsOn,
    createdAt: c.createdAt,
    owner: { name: c.ownerName, email: c.ownerEmail, phone: c.ownerPhone, active: true },
    counts: { customers: c.customers, orders: c.orders, ordersCreated: c.ordersCreated },
    deletion: (() => {
      const d = state.deletions.find((x) => x.companyId === id && x.status === 'pending')
      return d ? { id: d.id, requestedAt: d.requestedAt, deleteAfter: d.deleteAfter } : null
    })(),
    notices: byNewest(state.notices.filter((n) => n.companyId === id)).map((n) => {
      const { companyId: _companyId, ...rest } = n
      return rest
    }),
    changes: byNewest(state.changes.filter((x) => x.companyId === id)).map((x) => {
      const { companyId: _companyId, ...rest } = x
      return rest
    }),
  }
}

function mockDevice(
  memberName: string,
  clientId: string,
  model: string,
  os: string,
  build: [string, number],
  lastSeenHoursAgo: number,
): AdminCompanyDevice {
  const hour = 3_600_000
  return {
    memberId: `mock-member-${memberName}`,
    memberName,
    clientId,
    appVersion: build[0],
    appBuild: build[1],
    osVersion: os,
    deviceModel: model,
    firstSeenAt: new Date(Date.now() - 20 * 24 * hour).toISOString(),
    lastSeenAt: new Date(Date.now() - lastSeenHoursAgo * hour).toISOString(),
  }
}

/** Sabit örnek veri: Bitiyor Dekor'da iki kişi (biri iki cihazlı), diğer firmalar boş. */
const MOCK_DEVICES: Record<string, AdminCompanyDevice[]> = {
  'mock-company-bitiyor': [
    mockDevice(
      'Can Bitiyor',
      'aaaaaaaa-0000-0000-0000-000000000001',
      'samsung SM-X210',
      '14 (API 34)',
      ['1.0.21', 22],
      2,
    ),
    mockDevice(
      'Can Bitiyor',
      'aaaaaaaa-0000-0000-0000-000000000002',
      'samsung SM-T510',
      '11 (API 30)',
      ['1.0.19', 20],
      96,
    ),
    mockDevice(
      'Ece Çalışan',
      'bbbbbbbb-0000-0000-0000-000000000001',
      'lenovo TB-X606F',
      '10 (API 29)',
      ['1.0.20', 21],
      30,
    ),
  ],
}

export async function mockCompanyDevices(id: string): Promise<AdminCompanyDevice[]> {
  await delay(250)
  const state = requireAdmin()
  if (!state.companies.some((x) => x.id === id)) throw new ApiError('not_found')
  return [...(MOCK_DEVICES[id] ?? [])].sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
}

export async function mockGrantTrial(
  companyId: string,
  days: number,
  note: string | null,
): Promise<string> {
  await delay(300)
  const state = requireAdmin()
  if (!Number.isInteger(days) || days < 1 || days > MAX_TRIAL_DAYS) {
    throw new ApiError('invalid_input')
  }
  const company = state.companies.find((c) => c.id === companyId)
  if (!company) throw new ApiError('not_found')
  const newEnds = applyExtension(state, company, days, {
    kind: 'trial',
    planCode: null,
    note: note?.trim() || null,
  })
  writeState(state)
  return newEnds
}

export async function mockUpdateBilling(input: BillingSettingsInput): Promise<void> {
  await delay(300)
  const state = requireAdmin()
  const iban = input.iban.replace(/\s+/g, '').toUpperCase()
  if (iban !== '' && !IBAN_PATTERN.test(iban)) throw new ApiError('invalid_iban')
  state.settings = {
    accountHolder: input.accountHolder.trim(),
    bankName: input.bankName.trim(),
    iban,
  }
  writeState(state)
}

export async function mockPlansAll(): Promise<AdminPlan[]> {
  await delay(250)
  return [...requireAdmin().plans].sort((a, b) => a.sort - b.sort)
}

export async function mockUpdatePlan(input: PlanUpdateInput): Promise<void> {
  await delay(300)
  const state = requireAdmin()
  const plan = state.plans.find((p) => p.code === input.code)
  if (!plan) throw new ApiError('not_found')
  const name = input.name.trim()
  if (!name || input.priceTry < 0) throw new ApiError('invalid_input')
  // Sipariş sınırı yok; pasif ücretsiz paket düzenlenmez; deneme süresi 1-90 gün, fiyat 0.
  if (input.code === 'free') throw new ApiError('invalid_input')
  if (input.code === 'trial') {
    const days = input.durationDays
    if (input.priceTry !== 0 || days === null || days < 1 || days > MAX_TRIAL_PLAN_DAYS) {
      throw new ApiError('invalid_input')
    }
  } else if (input.durationDays === null || input.durationDays < 1) {
    throw new ApiError('invalid_input')
  }
  Object.assign(plan, {
    name,
    description: input.description?.trim() || null,
    features: input.features.map((f) => f.trim()).filter(Boolean),
    priceTry: input.priceTry,
    durationDays: input.durationDays,
    active: input.active,
  })
  writeState(state)
}
