import { toCloud, type CloudRow, type CloudTable, type PulledPayload } from '@shared/sync/mapping'
import { TABLES_PARENT_FIRST, type TableName, type TableRowMap } from '@shared/persistence/rows'
import { delay } from './delay'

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
    fabrics: [
      {
        id: id(30),
        category: 'fabric',
        brand: 'Örnek Marka',
        model: 'Tül 101',
        color: 'Krem',
        unit: 'mt',
        last_used_at: null,
        created_at: older,
        archived_at: null,
      },
    ],
    fabric_prices: [{ id: id(30), unit_price: 120, price_updated_at: older }],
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
        payment_terms: null,
      },
    ],
    rooms: [
      { id: id(20), order_id: id(10), sort_index: 0, name: 'Salon' },
      { id: id(21), order_id: id(11), sort_index: 0, name: 'Yatak Odası' },
      { id: id(22), order_id: id(13), sort_index: 0, name: 'Mutfak' },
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
    ],
    // Fiyat tabloları ana satırlarla aynı id'yi taşır (v27); sipariş fiyatı satırı yoksa varsayılan gelir.
    order_prices: [10, 11, 12, 13].map((n) => ({
      id: id(n),
      order_id: id(n),
      discount: null,
      discount_percent: null,
      discount_divisor: null,
      discount_includes_items: 0,
      deposit: null,
      deposit_method: null,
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

export async function mockCompanyDataPull(): Promise<PulledPayload> {
  await delay()
  return toPayload(buildSeed())
}
