import type { PlanInfo, UsagePlanCode, PaymentStatus, PlanCode } from '@/types/api'
import { addDays, istanbulToday } from '@/lib/dates'

export interface MockCompany {
  id: string
  name: string
  city: string
  phone: string
  ownerName: string
  ownerEmail: string
  ownerPhone: string
  reference: string
  planCode: UsagePlanCode
  endsOn: string
  ordersCreated: number
  customers: number
  orders: number
  createdAt: string
  isTest?: boolean
  /** Sahibi pasif: sunucu duyuru alıcısı saymaz, panelin firma listesinden anlaşılmaz. */
  ownerInactive?: boolean
  isFirstHundred?: boolean
}

export interface MockNotice {
  id: string
  companyId: string
  planCode: PlanCode
  amountTry: number
  planPriceTry: number
  note: string | null
  status: PaymentStatus
  createdAt: string
  decidedAt: string | null
  decisionNote: string | null
}

export interface MockChange {
  id: string
  companyId: string
  kind: 'payment' | 'trial'
  planCode: PlanCode | null
  days: number
  oldEndsOn: string
  newEndsOn: string
  note: string | null
  createdAt: string
}

export interface MockDeletion {
  id: string
  companyId: string
  companyName: string
  ownerName: string
  ownerEmail: string
  requestedAt: string
  deleteAfter: string
  status: 'pending' | 'cancelled' | 'completed'
  completedAt: string | null
}

export interface MockDeletedCompany {
  id: string
  name: string
  reference: string
  deletedAt: string
}

export interface MockBillingState {
  settings: { accountHolder: string; bankName: string; iban: string }
  plans: Array<PlanInfo & { active: boolean }>
  companies: MockCompany[]
  notices: MockNotice[]
  changes: MockChange[]
  deletions: MockDeletion[]
  deletedCompanies: MockDeletedCompany[]
}

/** Giriş hesabı → firma. Yönetici hesabı `yonetici@…` firmasızdır. */
export const ACCOUNT_COMPANIES: Record<string, string> = {
  'demo@perdestudio.test': 'mock-company-1',
  'pasif@perdestudio.test': 'mock-company-1',
  'tolerans@perdestudio.test': 'mock-company-mock-user-4',
  'saltokunur@perdestudio.test': 'mock-company-bora',
  'bitiyor@perdestudio.test': 'mock-company-bitiyor',
  'deneme@perdestudio.test': 'mock-company-deneme',
  'bekleyen@perdestudio.test': 'mock-company-bekleyen',
  'yonetici-firmali@perdestudio.test': 'mock-company-yonetici',
}

export const ADMIN_EMAILS = new Set([
  'yonetici@perdestudio.test',
  'yonetici-firmali@perdestudio.test',
])

/** Firma sahibi olmayan (çalışan) hesaplar. */
export const STAFF_EMAILS = new Set(['pasif@perdestudio.test'])

function iso(daysAgo: number): string {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  return d.toISOString()
}

const today = istanbulToday()

function company(
  id: string,
  name: string,
  city: string,
  owner: [string, string, string],
  reference: string,
  planCode: UsagePlanCode,
  endsInDays: number,
  extra: Partial<MockCompany> = {},
): MockCompany {
  return {
    id,
    name,
    city,
    phone: owner[2],
    ownerName: owner[0],
    ownerEmail: owner[1],
    ownerPhone: owner[2],
    reference,
    planCode,
    endsOn: addDays(today, endsInDays),
    ordersCreated: 0,
    customers: 0,
    orders: 0,
    createdAt: iso(40),
    ...extra,
  }
}

const PHONE_SHARED = '05551112233'

const COMPANIES: MockCompany[] = [
  company(
    'mock-company-1',
    'Yılmaz Perde Evi',
    'Kayseri',
    ['Ayşe Yılmaz', 'demo@perdestudio.test', PHONE_SHARED],
    'PS-4821',
    'paid',
    23,
    { ordersCreated: 12, customers: 18, orders: 12 },
  ),
  company(
    'mock-company-mock-user-4',
    'Demir Perde',
    'Ankara',
    ['Elif Demir', 'tolerans@perdestudio.test', '05324445566'],
    'PS-1507',
    'trial',
    -3,
    { ordersCreated: 2, customers: 3, orders: 2 },
  ),
  company(
    'mock-company-bitiyor',
    'Bitiyor Dekor',
    'İzmir',
    ['Can Bitiyor', 'bitiyor@perdestudio.test', '05331234567'],
    'PS-7305',
    'monthly',
    5,
    { ordersCreated: 31, customers: 40, orders: 29 },
  ),
  company(
    'mock-company-deneme',
    'Deneme Tekstil',
    'Bursa',
    ['Deniz Deneme', 'deneme@perdestudio.test', '05427778899'],
    'PS-2290',
    'trial',
    9,
    { ordersCreated: 4, customers: 5, orders: 4, isFirstHundred: true },
  ),
  company(
    'mock-company-bekleyen',
    'Kaya Tekstil',
    'Kayseri',
    ['Mehmet Kaya', 'bekleyen@perdestudio.test', PHONE_SHARED],
    'PS-9014',
    'trial',
    12,
    { ordersCreated: 3, customers: 3, orders: 3 },
  ),
  company(
    'mock-company-yonetici',
    'Perde Studio Mağaza',
    'Kayseri',
    ['Yönetici Kişi', 'yonetici-firmali@perdestudio.test', '05001112200'],
    'PS-1000',
    'paid',
    2000,
    { ordersCreated: 0, isTest: true },
  ),
  company(
    'mock-company-aksoy',
    'Aksoy Perde',
    'Konya',
    ['Selin Aksoy', 'aksoy@ornek.test', '05359990011'],
    'PS-3366',
    'yearly',
    200,
    { ordersCreated: 88, customers: 120, orders: 80 },
  ),
  company(
    'mock-company-yeni',
    'Yeni Perde',
    'Van',
    ['Umut Yeni', 'yeni@ornek.test', '05067778899'],
    'PS-6120',
    'trial',
    28,
    { createdAt: iso(2) },
  ),
  company(
    'mock-company-bora',
    'Bora Ev Tekstili',
    'Adana',
    ['Bora Şen', 'bora@ornek.test', '05061230044'],
    'PS-8842',
    'trial',
    -40,
    { ordersCreated: 3, customers: 4, orders: 3 },
  ),
]

function notice(
  id: string,
  companyId: string,
  planCode: PlanCode,
  amount: number,
  price: number,
  status: PaymentStatus,
  daysAgo: number,
  extra: Partial<MockNotice> = {},
): MockNotice {
  return {
    id,
    companyId,
    planCode,
    amountTry: amount,
    planPriceTry: price,
    note: null,
    status,
    createdAt: iso(daysAgo),
    decidedAt: status === 'pending' ? null : iso(daysAgo - 1),
    decisionNote: null,
    ...extra,
  }
}

const NOTICES: MockNotice[] = [
  notice('n-1', 'mock-company-bekleyen', 'monthly', 999, 999, 'pending', 0, {
    note: 'Dekont WhatsApp ile gönderildi.',
  }),
  notice('n-2', 'mock-company-aksoy', 'yearly', 9000, 9990, 'pending', 1),
  notice('n-3', 'mock-company-bitiyor', 'monthly', 999, 999, 'approved', 35),
  notice('n-4', 'mock-company-bitiyor', 'yearly', 9990, 9990, 'rejected', 20, {
    decisionNote: 'Havale görünmüyor, tekrar kontrol edin.',
  }),
  notice('n-5', 'mock-company-bitiyor', 'monthly', 999, 999, 'cancelled', 10),
]

const CHANGES: MockChange[] = [
  {
    id: 'c-1',
    companyId: 'mock-company-bitiyor',
    kind: 'payment',
    planCode: 'monthly',
    days: 30,
    oldEndsOn: addDays(today, -26),
    newEndsOn: addDays(today, 5),
    note: null,
    createdAt: iso(34),
  },
  {
    id: 'c-2',
    companyId: 'mock-company-deneme',
    kind: 'trial',
    planCode: null,
    days: 14,
    oldEndsOn: addDays(today, -6),
    newEndsOn: addDays(today, 9),
    note: 'Tanışma',
    createdAt: iso(14),
  },
]

function deletion(
  id: string,
  companyId: string,
  companyName: string,
  owner: [string, string],
  requestedDaysAgo: number,
  extra: Partial<MockDeletion> = {},
): MockDeletion {
  return {
    id,
    companyId,
    companyName,
    ownerName: owner[0],
    ownerEmail: owner[1],
    requestedAt: iso(requestedDaysAgo),
    deleteAfter: addDays(today, 30 - requestedDaysAgo),
    status: 'pending',
    completedAt: null,
    ...extra,
  }
}

// Bitiyor: talep sürüyor (süre dolmadı). Aksoy: 31 gün önce istedi, silinebilir.
const DELETIONS: MockDeletion[] = [
  deletion(
    'd-1',
    'mock-company-bitiyor',
    'Bitiyor Dekor',
    ['Can Bitiyor', 'bitiyor@perdestudio.test'],
    4,
  ),
  deletion('d-2', 'mock-company-aksoy', 'Aksoy Perde', ['Selin Aksoy', 'aksoy@ornek.test'], 31),
]

const DELETED_COMPANIES: MockDeletedCompany[] = [
  { id: 'mock-company-silinen', name: 'Eski Perde Ltd.', reference: 'PS-5120', deletedAt: iso(12) },
]

const PLANS: MockBillingState['plans'] = [
  {
    code: 'free',
    name: 'Ücretsiz',
    description: null,
    features: ['3 siparişe kadar', 'Tablet ve web panel', "Teklif, imalat föyü ve sözleşme PDF'i"],
    priceTry: 0,
    durationDays: null,
    sort: 1,
    active: false,
  },
  {
    code: 'trial',
    name: 'Deneme',
    description: null,
    features: ['30 gün ücretsiz', 'Tablet ve web panel', 'Bütün özellikler açık'],
    priceTry: 0,
    durationDays: 30,
    sort: 1,
    active: true,
  },
  {
    code: 'monthly',
    name: 'Aylık',
    description: null,
    features: [
      'Sınırsız sipariş',
      'Ölçüden otomatik pencere çizimi',
      "Teklif, imalat föyü ve sözleşme PDF'i",
      'Tablet ve web panel',
      'Verileriniz bulutta yedekli',
    ],
    priceTry: 600,
    durationDays: 30,
    sort: 2,
    active: true,
  },
  {
    code: 'yearly',
    name: 'Yıllık',
    description: '12 ay kullanın, 10 ay ödeyin',
    features: [
      'Sınırsız sipariş',
      'Ölçüden otomatik pencere çizimi',
      "Teklif, imalat föyü ve sözleşme PDF'i",
      'Tablet ve web panel',
      'Verileriniz bulutta yedekli',
    ],
    priceTry: 6000,
    durationDays: 365,
    sort: 3,
    active: true,
  },
]

export function seedBillingState(): MockBillingState {
  return {
    settings: {
      accountHolder: 'Perde Studio',
      bankName: 'Örnek Bankası',
      iban: 'TR330006100519786457841326',
    },
    plans: PLANS,
    companies: COMPANIES,
    notices: NOTICES,
    changes: CHANGES,
    deletions: DELETIONS,
    deletedCompanies: DELETED_COMPANIES,
  }
}
