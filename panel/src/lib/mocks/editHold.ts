import {
  parseClaimResult,
  parseEditHold,
  type EditClaimResult,
  type EditHoldHolder,
} from '@shared/domain/editHold'
import { getPanelClientId } from '@/lib/clientId'
import { ApiError } from '@/lib/errors'
import {
  mockCompanyDataPull,
  mockOpenConflict,
  mockOrderLocked,
  mockRemoteEdit,
} from './companyData'
import { delay } from './delay'

/**
 * Mock modu için düzenleme tutuşu (Web D1): sunucunun `order_edit_*` RPC'lerinin bellek içi karşılığı.
 * İlk örnek sipariş tabletin elinde başlar ("Örnek Usta", 3 gün önce) ki Devral ve Bırak denenebilsin.
 */
const WEB_HOLD_MS = 30 * 60_000
const SEEDED_ORDER_ID = '00000000-0000-4000-8000-000000000010'
const DAY_MS = 24 * 60 * 60_000

interface MockHold {
  fullName: string
  clientKind: 'tablet' | 'web'
  clientId: string
  claimedAt: number
  expiresAt: number | null
}

const holds = new Map<string, MockHold>([
  [
    SEEDED_ORDER_ID,
    {
      fullName: 'Örnek Usta',
      clientKind: 'tablet',
      clientId: 'mock-tablet-client',
      claimedAt: Date.now() - 3 * DAY_MS,
      expiresAt: null,
    },
  ],
])

function liveHold(orderId: string): MockHold | null {
  const hold = holds.get(orderId)
  if (!hold) return null
  if (hold.expiresAt !== null && hold.expiresAt <= Date.now()) {
    holds.delete(orderId)
    return null
  }
  return hold
}

function toHolder(hold: MockHold | null): EditHoldHolder | null {
  if (!hold) return null
  return parseEditHold({
    member_id: 'mock-member',
    full_name: hold.fullName,
    client_kind: hold.clientKind,
    client_id: hold.clientId,
    claimed_at: new Date(hold.claimedAt).toISOString(),
    expires_at: hold.expiresAt === null ? null : new Date(hold.expiresAt).toISOString(),
  })
}

export async function mockEditHoldStatus(orderId: string): Promise<EditHoldHolder | null> {
  await delay(150)
  return toHolder(liveHold(orderId))
}

export async function mockEditHoldClaim(
  orderId: string,
  takeover: boolean,
): Promise<EditClaimResult> {
  if (!navigator.onLine) throw new ApiError('network')
  await delay(200)
  const me = getPanelClientId()
  const now = Date.now()
  // Sunucu gibi: tamamlanmış sipariş tutuş vermez.
  if (mockOrderLocked(orderId)) return parseClaimResult({ held_by_me: false, holder: null })
  const current = liveHold(orderId)
  // Mock oturumu hep yönetici (mocks/handlers.ts), devralma serbest.
  if (current === null || current.clientId === me || takeover) {
    holds.set(orderId, {
      fullName: 'Mock Yönetici',
      clientKind: 'web',
      clientId: me,
      claimedAt: current?.clientId === me ? current.claimedAt : now,
      expiresAt: now + WEB_HOLD_MS,
    })
  }
  const holder = toHolder(liveHold(orderId))
  return parseClaimResult({
    held_by_me: holder?.clientId === me,
    holder: holder && {
      member_id: holder.memberId,
      full_name: holder.fullName,
      client_kind: holder.clientKind,
      client_id: holder.clientId,
      claimed_at: holder.claimedAt,
      expires_at: holder.expiresAt,
    },
  })
}

export async function mockEditHoldRelease(orderId: string): Promise<void> {
  await delay(150)
  if (liveHold(orderId)?.clientId === getPanelClientId()) holds.delete(orderId)
}

/** Sunucu gibi: tamamlanan siparişin tutuşu silinir. */
export function mockDropHold(orderId: string): void {
  holds.delete(orderId)
}

/** Siparişi başka bir istemci tutuyorsa onun adı (yazma kapısı için), yoksa `null`. */
export function mockOtherHolder(orderId: string, clientId: string): string | null {
  const hold = liveHold(orderId)
  return hold !== null && hold.clientId !== clientId ? hold.fullName : null
}

/** Elle deneme için (yalnız mock modu): tablet siparişin tutuşunu devralmış gibi yapar. Konsoldan `__perdeMock.tabletTakeover(id)`. */
export function mockTabletTakeover(orderId: string): void {
  holds.set(orderId, {
    fullName: 'Örnek Usta',
    clientKind: 'tablet',
    clientId: 'mock-tablet-client',
    claimedAt: Date.now(),
    expiresAt: null,
  })
}

if (import.meta.env.VITE_USE_MOCKS === 'true' && typeof window !== 'undefined') {
  ;(window as unknown as { __perdeMock?: object }).__perdeMock = {
    tabletTakeover: mockTabletTakeover,
    remoteEdit: mockRemoteEdit,
    pull: mockCompanyDataPull,
    conflict: mockOpenConflict,
  }
}
