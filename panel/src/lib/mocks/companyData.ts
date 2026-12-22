import { toCloud, type CloudRow, type CloudTable, type PulledPayload } from '@shared/sync/mapping'
import { TABLES_PARENT_FIRST, type TableName, type TableRowMap } from '@shared/persistence/rows'
import { stateFromPull } from '@shared/sync/pulledState'
import { buildContractSnapshot } from '@shared/domain/contract'
import { createSignature } from '@shared/domain/signature'
import type { PushEnvelope } from '@shared/sync/pushPayload'
import { mockOtherHolder } from './editHold'
import { delay } from './delay'
import { mockSessionRole } from './handlers'

/** Sunucudaki gibi yalnız yöneticinin yazabildiği katalog tabloları (`sync_push` §3.4). */
const OWNER_ONLY_TABLES: readonly CloudTable[] = ['brands', 'fabrics', 'fabric_prices']

/**
 * Mock modu için örnek firma verisi (`sync_pull` biçiminde). Satırlar yerel tipte yazılır, bulut biçimine
 * tabletin eşlemesi (`toCloud`) çevirir; böylece gerçek yanıtla aynı yoldan geçer. Hepsi uydurma.
 */
type Seed = { [T in TableName]?: TableRowMap[T][] }

const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

function isoDaysAgo(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString()
}

function buildSeed(): Seed {
  const thisMonth = new Date().toISOString()
  const older = isoDaysAgo(70)
  const archivedAt = isoDaysAgo(20)
  return {
    customers: [
      {
        id: id(1),
        name: 'Örnek Ayşe Yılmaz',
        phone: '0555 000 00 01',
        address: 'Örnek Mah. 12. Sok. No:3 Kayseri',
        created_at: older,
        archived_at: null,
      },
      {
        id: id(2),
        name: 'Örnek Mehmet Kaya',
        phone: '0555 000 00 02',
        address: null,
        created_at: thisMonth,
        archived_at: null,
      },
      {
        id: id(3),
        name: 'Örnek Zeynep Demir',
        phone: null,
        address: 'Örnek Cad. 5',
        created_at: older,
        archived_at: archivedAt,
      },
    ],
    brands: [
      {
        id: id(40),
        name: 'Örnek Marka',
        supplier_name: 'Örnek Tedarik Ltd.',
        phone: '0555 000 00 09',
        email: null,
        address: null,
        note: null,
        created_at: older,
        archived_at: null,
      },
    ],
    fabrics: [
      {
        id: id(30),
        category: 'fabric',
        brand: 'Örnek Marka',
        brand_id: id(40),
        model: 'Tül 101',
        color: 'Krem',
        unit: 'mt',
        last_used_at: null,
        created_at: older,
        archived_at: null,
      },
      {
        id: id(31),
        category: 'fabric',
        brand: 'Örnek Marka',
        brand_id: id(40),
        model: 'Fon 202',
        color: 'Gri',
        unit: 'mt',
        last_used_at: null,
        created_at: older,
        archived_at: null,
      },
    ],
    fabric_prices: [
      { id: id(30), unit_price: 120, price_updated_at: older },
      { id: id(31), unit_price: 450, price_updated_at: older },
    ],
    pleat_types: [
      { id: id(35), sort_index: 0, name: "Örnek 2,5'lu pile", ratio: 2.5, archived_at: null },
    ],
    shop_settings: [
      {
        id: 'shop',
        fabric_allowance_cm: 20,
        shop_name: 'Örnek Perde Evi',
        shop_address: null,
        shop_phone: null,
        shop_logo: null,
        shop_tax_office: null,
        shop_tax_number: null,
        min_plise_m2: 1,
        min_mechanical_m2: 0.8,
        quantity_round_step: 0.1,
        ribbon_spacing_cm: 5,
        delivery_reminder_days: 2,
      },
    ],
    orders: [
      {
        id: id(10),
        customer_id: id(1),
        number: 1,
        status: 'measuring',
        order_date: thisMonth,
        delivery_date: null,
        model_no: null,
        note: null,
        archived_at: null,
        locked_at: null,
        cancelled_at: null,
        payment_terms: null,
      },
      {
        id: id(11),
        customer_id: id(1),
        number: 2,
        status: 'measuring',
        order_date: older,
        delivery_date: null,
        model_no: null,
        note: null,
        archived_at: null,
        locked_at: older,
        cancelled_at: null,
        payment_terms: null,
      },
      {
        id: id(12),
        customer_id: id(2),
        number: 3,
        status: 'draft',
        order_date: thisMonth,
        delivery_date: null,
        model_no: null,
        note: null,
        archived_at: null,
        locked_at: null,
        cancelled_at: null,
        payment_terms: null,
      },
      {
        id: id(13),
        customer_id: id(3),
        number: 4,
        status: 'measuring',
        order_date: older,
        delivery_date: null,
        model_no: null,
        note: null,
        archived_at: archivedAt,
        locked_at: null,
        cancelled_at: null,
        payment_terms: null,
      },
      {
        id: id(14),
        customer_id: id(1),
        number: 5,
        status: 'measuring',
        order_date: thisMonth,
        delivery_date: '2026-12-30',
        model_no: 'Örnek-M1',
        note: 'Örnek sipariş notu: teslimat öncesi arayın.',
        archived_at: null,
        locked_at: null,
        cancelled_at: null,
        payment_terms: null,
      },
      // Kilitli sipariş, iki imzalı sözleşmeyle (sözleşme kaydı `withSignedContract` ile eklenir).
      {
        id: id(15),
        customer_id: id(2),
        number: 6,
        status: 'measuring',
        order_date: older,
        delivery_date: '2026-12-28',
        model_no: null,
        note: null,
        archived_at: null,
        locked_at: isoDaysAgo(5),
        cancelled_at: null,
        payment_terms: 'Örnek ödeme şartı: kalan tutar tesliminde ödenir.',
      },
    ],
    rooms: [
      { id: id(20), order_id: id(10), sort_index: 0, name: 'Salon' },
      { id: id(21), order_id: id(11), sort_index: 0, name: 'Yatak Odası' },
      { id: id(22), order_id: id(13), sort_index: 0, name: 'Mutfak' },
      { id: id(23), order_id: id(14), sort_index: 0, name: 'Örnek Salon' },
      { id: id(24), order_id: id(14), sort_index: 1, name: 'Örnek Çocuk Odası' },
      { id: id(25), order_id: id(15), sort_index: 0, name: 'Örnek Oturma Odası' },
    ],
    windows: [
      {
        id: id(40),
        room_id: id(20),
        order_id: id(10),
        sort_index: 0,
        left_height: 210,
        right_height: null,
        canvas_x: 0.5,
        canvas_y: 0.5,
        note: null,
      },
      {
        id: id(41),
        room_id: id(21),
        order_id: id(11),
        sort_index: 0,
        left_height: 200,
        right_height: null,
        canvas_x: 0.5,
        canvas_y: 0.5,
        note: null,
      },
      {
        id: id(42),
        room_id: id(22),
        order_id: id(13),
        sort_index: 0,
        left_height: 120,
        right_height: null,
        canvas_x: 0.5,
        canvas_y: 0.5,
        note: null,
      },
      // Zengin sipariş: iki pencere (biri eksik ölçülü) ve ikinci odada pencere yok.
      {
        id: id(43),
        room_id: id(23),
        order_id: id(14),
        sort_index: 0,
        left_height: 250,
        right_height: 250,
        canvas_x: 0.3,
        canvas_y: 0.5,
        note: null,
      },
      {
        id: id(44),
        room_id: id(23),
        order_id: id(14),
        sort_index: 1,
        left_height: 220,
        right_height: null,
        canvas_x: 0.7,
        canvas_y: 0.5,
        note: null,
      },
      {
        id: id(45),
        room_id: id(25),
        order_id: id(15),
        sort_index: 0,
        left_height: 230,
        right_height: 230,
        canvas_x: 0.5,
        canvas_y: 0.5,
        note: null,
      },
    ],
    width_segments: [
      {
        id: id(50),
        window_id: id(40),
        order_id: id(10),
        sort_index: 0,
        kind: 'glass',
        width: 180,
        note: null,
      },
      {
        id: id(51),
        window_id: id(41),
        order_id: id(11),
        sort_index: 0,
        kind: 'glass',
        width: 150,
        note: null,
      },
      {
        id: id(52),
        window_id: id(42),
        order_id: id(13),
        sort_index: 0,
        kind: 'glass',
        width: 100,
        note: null,
      },
      {
        id: id(53),
        window_id: id(43),
        order_id: id(14),
        sort_index: 0,
        kind: 'wall',
        width: 30,
        note: null,
      },
      {
        id: id(54),
        window_id: id(43),
        order_id: id(14),
        sort_index: 1,
        kind: 'glass',
        width: 120,
        note: null,
      },
      {
        id: id(55),
        window_id: id(43),
        order_id: id(14),
        sort_index: 2,
        kind: 'wall',
        width: 30,
        note: null,
      },
      {
        id: id(56),
        window_id: id(44),
        order_id: id(14),
        sort_index: 0,
        kind: 'glass',
        width: null,
        note: null,
      },
      {
        id: id(57),
        window_id: id(45),
        order_id: id(15),
        sort_index: 0,
        kind: 'glass',
        width: 200,
        note: null,
      },
    ],
    product_layers: [
      {
        id: id(60),
        window_id: id(40),
        order_id: id(10),
        sort_index: 0,
        type: 'tul',
        side: null,
        segment_id: null,
        width: 180,
        height: 210,
        note: null,
        fabric_id: id(30),
        variant_id: null,
        pleat_type_id: null,
        quantity: null,
        quantity_manual: 0,
        chain_side: null,
        included: 1,
        quantity_unit: null,
        options: null,
        pair_id: null,
        pair_part: null,
        supply_status: 'not_ordered',
      },
      {
        id: id(61),
        window_id: id(41),
        order_id: id(11),
        sort_index: 0,
        type: 'fon',
        side: 'left',
        segment_id: null,
        width: 75,
        height: 200,
        note: null,
        fabric_id: null,
        variant_id: null,
        pleat_type_id: null,
        quantity: null,
        quantity_manual: 0,
        chain_side: null,
        included: 1,
        quantity_unit: null,
        options: null,
        pair_id: null,
        pair_part: null,
        supply_status: 'not_ordered',
      },
      {
        id: id(62),
        window_id: id(43),
        order_id: id(14),
        sort_index: 0,
        type: 'tul',
        side: null,
        segment_id: null,
        width: 180,
        height: 250,
        note: null,
        fabric_id: id(30),
        variant_id: null,
        pleat_type_id: id(35),
        quantity: 4.5,
        quantity_manual: 0,
        chain_side: null,
        included: 1,
        quantity_unit: null,
        options: null,
        pair_id: null,
        pair_part: null,
        supply_status: 'ordered',
      },
      {
        id: id(63),
        window_id: id(43),
        order_id: id(14),
        sort_index: 1,
        type: 'fon',
        side: 'left',
        segment_id: null,
        width: 60,
        height: 250,
        note: null,
        fabric_id: id(31),
        variant_id: null,
        pleat_type_id: null,
        quantity: 3.2,
        quantity_manual: 0,
        chain_side: null,
        included: 1,
        quantity_unit: null,
        options: null,
        pair_id: null,
        pair_part: null,
        supply_status: 'not_ordered',
      },
      {
        id: id(64),
        window_id: id(44),
        order_id: id(14),
        sort_index: 0,
        type: 'stor',
        side: null,
        segment_id: id(56),
        width: null,
        height: null,
        note: null,
        fabric_id: null,
        variant_id: null,
        pleat_type_id: null,
        quantity: null,
        quantity_manual: 0,
        chain_side: null,
        included: 1,
        quantity_unit: null,
        options: null,
        pair_id: null,
        pair_part: null,
        supply_status: 'not_ordered',
      },
      {
        id: id(65),
        window_id: id(44),
        order_id: id(14),
        sort_index: 1,
        type: 'jaluzi',
        side: null,
        segment_id: null,
        width: 100,
        height: 120,
        note: null,
        fabric_id: null,
        variant_id: null,
        pleat_type_id: null,
        quantity: 1.2,
        quantity_manual: 0,
        chain_side: null,
        included: 0,
        quantity_unit: null,
        options: null,
        pair_id: null,
        pair_part: null,
        supply_status: 'not_ordered',
      },
      {
        id: id(66),
        window_id: id(45),
        order_id: id(15),
        sort_index: 0,
        type: 'tul',
        side: null,
        segment_id: null,
        width: 200,
        height: 230,
        note: null,
        fabric_id: id(30),
        variant_id: null,
        pleat_type_id: id(35),
        quantity: 5,
        quantity_manual: 0,
        chain_side: null,
        included: 1,
        quantity_unit: null,
        options: null,
        pair_id: null,
        pair_part: null,
        supply_status: 'ordered',
      },
    ],
    contract_clauses: [
      {
        id: id(95),
        sort_index: 0,
        text: 'Örnek madde: ürünler ölçüye göre üretilir.',
        archived_at: null,
      },
      {
        id: id(96),
        sort_index: 1,
        text: 'Örnek madde: teslim tarihi tahminidir.',
        archived_at: null,
      },
    ],
    // Fiyatlar: tülde miktar ve fiyat, fonda yalnız miktar (fiyat eksik), storda hiçbiri.
    layer_prices: [
      { id: id(62), order_id: id(14), unit_price: 120 },
      { id: id(63), order_id: id(14), unit_price: 450 },
      { id: id(64), order_id: id(14), unit_price: null },
      { id: id(65), order_id: id(14), unit_price: 800 },
      { id: id(66), order_id: id(15), unit_price: 120 },
    ],
    // Fonun ek kalemi (fiyatlı), storun ek kalemi (fiyatsız: toplama girmez).
    layer_addons: [
      {
        id: id(70),
        layer_id: id(63),
        order_id: id(14),
        sort_index: 0,
        name: 'Örnek Zıgıl',
        unit: 'adet',
        quantity: 2,
        source: 'manual',
        supply_status: 'not_ordered',
      },
      {
        id: id(71),
        layer_id: id(64),
        order_id: id(14),
        sort_index: 0,
        name: 'Örnek Motor',
        unit: 'adet',
        quantity: 1,
        source: 'manual',
        supply_status: 'not_ordered',
      },
    ],
    addon_prices: [
      { id: id(70), order_id: id(14), unit_price: 50 },
      { id: id(71), order_id: id(14), unit_price: null },
    ],
    // Aksesuar: bir fiyatlı kalem, bir hediye (birim fiyat 0), bir fiyatsız kalem.
    order_items: [
      {
        id: id(80),
        order_id: id(14),
        sort_index: 0,
        name: 'Örnek Korniş',
        quantity: 2,
        unit: 'adet',
        supply_status: 'ordered',
      },
      {
        id: id(81),
        order_id: id(14),
        sort_index: 1,
        name: 'Örnek Askı Seti',
        quantity: 1,
        unit: 'adet',
        supply_status: 'in_shop',
      },
      {
        id: id(82),
        order_id: id(14),
        sort_index: 2,
        name: 'Örnek Bağ',
        quantity: null,
        unit: 'adet',
        supply_status: 'not_ordered',
      },
    ],
    order_item_prices: [
      { id: id(80), order_id: id(14), unit_price: 300 },
      { id: id(81), order_id: id(14), unit_price: 0 },
      { id: id(82), order_id: id(14), unit_price: null },
    ],
    order_payments: [
      { id: id(90), order_id: id(14), paid_on: '2026-12-10', amount: 500, method: 'cash' },
    ],
    // Fiyat tabloları ana satırlarla aynı id'yi taşır (v27); sipariş fiyatı satırı yoksa varsayılan gelir.
    order_prices: [10, 11, 12, 13, 14, 15].map((n) => ({
      id: id(n),
      order_id: id(n),
      discount: null,
      discount_percent: n === 14 ? 10 : null,
      discount_divisor: null,
      discount_includes_items: 0,
      deposit: n === 14 ? 1000 : n === 15 ? 300 : null,
      deposit_method: n === 14 || n === 15 ? 'transfer' : null,
    })),
  }
}

function toPayload(seed: Seed): PulledPayload {
  const tables: Partial<Record<CloudTable, CloudRow[]>> = {}
  let companySettings: CloudRow | null = null
  for (const table of TABLES_PARENT_FIRST) {
    for (const row of seed[table] ?? []) {
      const result = toCloud(table, row as never)
      if (!result.ok) throw new Error(result.detail)
      for (const entry of result.entries) {
        if (entry.table === 'company_settings') companySettings = entry.row
        else (tables[entry.table] ??= []).push(entry.row)
      }
    }
  }
  return {
    cursor: '0',
    server_now: new Date().toISOString(),
    company_settings: companySettings,
    tables,
  }
}

/** Örnek imza: iki kısa çizgi, `Signature` biçiminde (yalnız şekil). */
const SAMPLE_SIGNATURE = createSignature(300, 120, [
  [20, 80, 60, 30, 100, 90, 140, 40, 180, 85],
  [190, 95, 260, 60],
])

/**
 * Kilitli siparişe iki imzalı sözleşme ekler. Anlık görüntü, tabletteki gibi `buildContractSnapshot` ile
 * (önce sözleşmesiz durum çekilir) kurulur; böylece sipariş ve sözleşme tutarlı kalır.
 */
function withSignedContract(seed: Seed): Seed {
  const state = stateFromPull(toPayload(seed))
  const order = state.orders.find((o) => o.id === id(15))
  if (!order) return seed
  const customer = state.customers.find((c) => c.id === order.customerId) ?? null
  const snapshot = buildContractSnapshot({
    order,
    customer,
    shop: state.settings,
    clauses: state.contractClauses,
    fabrics: state.fabrics,
    pleatTypes: state.pleatTypes,
    variants: state.productVariants,
  })
  const signedAt = isoDaysAgo(4)
  return {
    ...seed,
    order_contracts: [
      {
        id: id(15),
        order_id: id(15),
        snapshot: JSON.stringify(snapshot),
        customer_signature: JSON.stringify(SAMPLE_SIGNATURE),
        customer_signed_at: signedAt,
        seller_signature: JSON.stringify(SAMPLE_SIGNATURE),
        seller_signed_at: signedAt,
        customer_national_id: null,
        reopened_at: null,
      },
    ],
  }
}

/**
 * Mock bulut: ilk çekmede tohumdan kurulur, sonra `mockCompanyDataPush` satırları (kimliğe göre) yerine koyar.
 * Sunucu gibi silinmiş satırları da döndürür (`deleted: true`); `stateFromPull` onları atar.
 */
let cloud: PulledPayload | null = null
/** Sunucudaki `order_number_counters` karşılığı: bir sonraki numara (tohumdaki en büyük + 1'den başlar). */
let nextNumber: number | null = null

function currentCloud(): PulledPayload {
  cloud ??= toPayload(withSignedContract(buildSeed()))
  return cloud
}

/** Sipariş tamamlanmış (kilitli) mı: mock tutuş sunucu gibi tamamlanmış siparişe tutuş vermesin diye. */
export function mockOrderLocked(orderId: string): boolean {
  const row = (currentCloud().tables.orders ?? []).find((order) => order.id === orderId)
  return row !== undefined && row.locked_at !== null && row.locked_at !== undefined
}

function highestOrderNumber(payload: PulledPayload): number {
  return (payload.tables.orders ?? []).reduce(
    (max, row) => Math.max(max, Number(row.number) || 0),
    0,
  )
}

export async function mockCompanyDataPull(): Promise<PulledPayload> {
  await delay()
  return structuredClone(currentCloud())
}

/** `sync_push`un bellek içi karşılığı: kapıyı (client_id) ve düzenleme tutuşunu denetler, satırları birleştirir. */
export async function mockCompanyDataPush(payload: PushEnvelope): Promise<PushResponseLike> {
  await delay()
  if (typeof payload.client_id !== 'string' || payload.client_id === '') {
    throw Object.assign(new Error('update_required'), { code: 'SY426' })
  }
  const current = currentCloud()
  const rejected: PushResponseLike['rejected'] = []
  const accepted: PushResponseLike['accepted'] = []
  if (payload.company_settings !== undefined) {
    // Sunucu gibi: boş ad yok sayılır (mevcut ad korunur), gelen diğer sütunlar yazılır.
    const incoming = structuredClone(payload.company_settings)
    const name = incoming.name
    if (typeof name !== 'string' || name.trim() === '') delete incoming.name
    current.company_settings = { ...(current.company_settings ?? {}), ...incoming }
    accepted.push({ table: 'company_settings', id: '' })
  }
  for (const [table, rows] of Object.entries(payload.tables) as [CloudTable, CloudRow[]][]) {
    for (const row of rows) {
      if (OWNER_ONLY_TABLES.includes(table) && mockSessionRole() !== 'owner') {
        rejected.push({
          table,
          id: String(row.id),
          reason: 'permission',
          detail: 'Katalogu yalnız yönetici değiştirir',
        })
        continue
      }
      // Kısmi satırlarda `order_id` yoktur (yalnız değişen sütunlar gelir): sunucu gibi var olan satırdan bul.
      const existing = (current.tables[table] ?? []).find((candidate) => candidate.id === row.id)
      const orderId = String(
        table === 'orders' ? row.id : (row.order_id ?? existing?.order_id ?? ''),
      )
      const holder = orderId === '' ? null : mockOtherHolder(orderId, payload.client_id)
      if (holder !== null) {
        rejected.push({
          table,
          id: String(row.id),
          reason: 'edit_held',
          detail: `${holder} düzenliyor`,
        })
        continue
      }
      const list = (current.tables[table] ??= [])
      const index = list.findIndex((existing) => existing.id === row.id)
      if (index === -1) list.push(structuredClone(row))
      else
        // Var olan satır: yalnız gelen sütunlar yazılır (sunucunun D2e davranışı).
        list[index] = {
          ...list[index],
          ...structuredClone(row),
          ...(table === 'orders' ? { number: list[index].number } : {}),
        }
      accepted.push({ table, id: String(row.id) })
    }
  }
  return { accepted, rejected }
}

/** `reserve_order_numbers(1)` karşılığı: sayaç ilerler, numara geri verilmez. */
export async function mockReserveOrderNumber(): Promise<number> {
  await delay(150)
  nextNumber ??= highestOrderNumber(currentCloud()) + 1
  const reserved = nextNumber
  nextNumber += 1
  return reserved
}

export interface PushResponseLike {
  accepted: { table: string; id: string }[]
  rejected: { table: string; id: string; reason: string; detail: string }[]
}
