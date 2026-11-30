import { applyPulledRows } from '../../persistence/applyRowOps';
import { loadOrderIdIndex, emptyOrderIdIndex, type OrderIdIndex } from '../../persistence/orderIdIndex';
import { migrate } from '../../persistence/migrations';
import { TABLE_COLUMNS, type TableName, type TableRowMap } from '../../persistence/rows';
import { openNodeDb } from '../../persistence/testing/nodeDb';
import { clearPending, FIXTURE, IDS, seedFixture } from '../../persistence/testing/syncFixture';
import { fromCloud, toCloud, type CloudEntry, type CloudRow, type CloudTable, type PulledPayload } from './mapping';

// Senkron K4b-2: eşleme gidiş-dönüşü (test 3) ve order_id türetme (test 4).

const TABLES = Object.keys(FIXTURE) as TableName[];

function indexFromFixture(): OrderIdIndex {
  const db = openNodeDb();
  migrate(db);
  seedFixture(db);
  return loadOrderIdIndex(db);
}

const INDEX = indexFromFixture();

function entriesOf(table: TableName, row: TableRowMap[TableName], index: OrderIdIndex = INDEX): CloudEntry[] {
  const result = toCloud(table, row as never, index);
  if (!result.ok) throw new Error(result.detail);
  return result.entries;
}

/** Gönderilen satırların sunucudan çekilmiş hâli: sunucu alanları eklenir, Postgres biçimleri taklit edilir. */
function asPulled(entries: readonly CloudEntry[], pgFormat: boolean): PulledPayload {
  const payload: PulledPayload = { cursor: '1', company_settings: null, tables: {} };
  for (const entry of entries) {
    const row: CloudRow = { ...entry.row, company_id: 'c', updated_at: '2026-11-30T10:00:00+00:00', updated_by: null, row_version: 1 };
    if (pgFormat) {
      for (const key of Object.keys(row)) {
        const value = row[key];
        if (/_at$|^order_date$/.test(key) && typeof value === 'string' && key !== 'updated_at') {
          // timestamptz: `+00:00` ve mikrosaniye
          row[key] = value.replace('Z', '+00:00').replace(/\.(\d{3})/, '.$1000');
        }
      }
    }
    if (entry.table === 'company_settings') {
      payload.company_settings = row;
    } else {
      (payload.tables[entry.table] ??= []).push(row);
    }
  }
  return payload;
}

function roundTrip(table: TableName, row: TableRowMap[TableName], pgFormat: boolean) {
  const pulled = fromCloud(asPulled(entriesOf(table, row), pgFormat));
  return (pulled[table] as { row: unknown; deleted: boolean }[] | undefined) ?? [];
}

/** `fabrics.last_used_at` gitmez: gidiş-dönüşte `null` döner (yerel değeri `applyPulledRows` korur). */
function expectedAfterTrip(table: TableName, row: TableRowMap[TableName]): unknown {
  return table === 'fabrics' ? { ...row, last_used_at: null } : row;
}

describe('eşleme gidiş-dönüşü: fromCloud(toCloud(x)) == x', () => {
  it('fixture 16 tablonun hepsini kapsar', () => {
    expect(TABLES).toHaveLength(16);
    for (const table of TABLES) expect(FIXTURE[table].length).toBeGreaterThan(0);
  });

  for (const table of TABLES) {
    for (const pgFormat of [false, true]) {
      it(`${table}${pgFormat ? ' (Postgres biçimli zaman damgalarıyla)' : ''}`, () => {
        for (const row of FIXTURE[table]) {
          const trip = roundTrip(table, row, pgFormat);
          expect(trip).toHaveLength(1);
          expect(trip[0].deleted).toBe(false);
          expect(trip[0].row).toStrictEqual(expectedAfterTrip(table, row));
        }
      });
    }
  }

  it('silinmiş satır: deleted bayrağı gider ve gelir (tombstone biçimiyle)', () => {
    const tombstone = { ...FIXTURE.customers[0], name: '', phone: null, address: null, deleted: 1 as const };
    const entries = entriesOf('customers', tombstone);
    expect(entries[0].row.deleted).toBe(true);
    const [trip] = roundTrip('customers', tombstone, true);
    expect(trip.deleted).toBe(true);
  });

  it('silinmiş sözleşme: boşaltılmış snapshot {} olarak gider, imzalar null', () => {
    const tombstone = {
      ...FIXTURE.order_contracts[0],
      snapshot: '',
      customer_signature: null,
      customer_signed_at: null,
      customer_national_id: null,
      deleted: 1 as const,
    };
    const [entry] = entriesOf('order_contracts', tombstone);
    expect(entry.row.snapshot).toEqual({});
    expect(entry.row.customer_signature).toBeNull();
    expect(entry.row.deleted).toBe(true);
  });
});

describe('eşleme tablosu (K3 §3 bulut sütunları)', () => {
  it('orders -> orders (fiyatsız) + order_prices (aynı id, order_id = id)', () => {
    const [main, price] = entriesOf('orders', FIXTURE.orders[0]);
    expect(main.table).toBe('orders');
    expect(Object.keys(main.row).sort()).toEqual(
      ['archived_at', 'customer_id', 'deleted', 'delivery_date', 'id', 'locked_at', 'model_no', 'note', 'number', 'order_date', 'payment_terms', 'status'].sort(),
    );
    expect(price).toEqual({
      table: 'order_prices',
      id: IDS.order,
      row: {
        id: IDS.order,
        order_id: IDS.order,
        discount: 100,
        discount_percent: null,
        discount_divisor: 2,
        discount_includes_items: true,
        deposit: 500.5,
        deposit_method: 'cash',
        deleted: false,
      },
    });
  });

  it('0/1 <-> boolean: katmanda quantity_manual ve included', () => {
    const [main, price] = entriesOf('product_layers', FIXTURE.product_layers[0]);
    expect(main.row.quantity_manual).toBe(true);
    expect(main.row.included).toBe(true);
    expect(main.table).toBe('product_layers');
    expect(price).toMatchObject({ table: 'layer_prices', row: { id: IDS.layerTul, order_id: IDS.order, unit_price: 99.99 } });
    expect(main.row).not.toHaveProperty('unit_price');
    const [fon] = entriesOf('product_layers', FIXTURE.product_layers[1]);
    expect(fon.row.quantity_manual).toBe(false);
    expect(fon.row.included).toBe(false);
  });

  it('JSON sütunları nesneye çözülür (options, snapshot, imza) ve geri metne döner', () => {
    const [layer] = entriesOf('product_layers', FIXTURE.product_layers[0]);
    expect(layer.row.options).toEqual({ a: 1, b: [true, null] });
    const [contract] = entriesOf('order_contracts', FIXTURE.order_contracts[0]);
    expect(contract.row.snapshot).toEqual({ clauses: ['Madde 1'], total: 1000 });
    expect(contract.row.customer_signature).toEqual({ strokes: [[1, 2], [3, 4]] });
    expect(contract.row.seller_signature).toBeNull();
    // jsonb anahtar sırasını değiştirir: yerel metin sırası bundan etkilenmez, içerik aynı kalır
    const pulled = asPulled([layer], false);
    (pulled.tables.product_layers as CloudRow[])[0].options = { b: [true, null], a: 1 };
    const back = fromCloud(pulled).product_layers?.[0].row as { options: string };
    expect(JSON.parse(back.options)).toEqual({ a: 1, b: [true, null] });
  });

  it('fabrics -> fabrics (last_used_at gitmez) + fabric_prices (unit_price, price_updated_at)', () => {
    const [main, price] = entriesOf('fabrics', FIXTURE.fabrics[0]);
    expect(main.row).not.toHaveProperty('last_used_at');
    expect(main.row).not.toHaveProperty('unit_price');
    expect(main.row).not.toHaveProperty('price_updated_at');
    expect(price).toEqual({
      table: 'fabric_prices',
      id: IDS.fabric,
      row: { id: IDS.fabric, unit_price: 120.5, price_updated_at: '2026-11-20T08:00:00.000Z', deleted: false },
    });
  });

  it('product_variants -> variant_prices; order_items -> order_item_prices; layer_addons -> addon_prices', () => {
    expect(entriesOf('product_variants', FIXTURE.product_variants[0])[1]).toMatchObject({
      table: 'variant_prices',
      row: { id: IDS.variant, unit_price: 80 },
    });
    expect(entriesOf('order_items', FIXTURE.order_items[0])[1]).toMatchObject({
      table: 'order_item_prices',
      row: { id: IDS.item, order_id: IDS.order, unit_price: 15.25 },
    });
    expect(entriesOf('layer_addons', FIXTURE.layer_addons[0])[1]).toMatchObject({
      table: 'addon_prices',
      row: { id: IDS.addon, order_id: IDS.order, unit_price: 5.5 },
    });
  });

  it('fiyatı olmayan tablolar tek satır', () => {
    for (const table of ['customers', 'order_payments', 'order_contracts', 'rooms', 'windows', 'width_segments', 'rustik_attachments', 'pleat_types', 'contract_clauses'] as const) {
      expect(entriesOf(table, FIXTURE[table][0])).toHaveLength(1);
    }
  });

  it('shop_settings -> company_settings (id yok, alan adları eşlenir)', () => {
    const [entry] = entriesOf('shop_settings', FIXTURE.shop_settings[0]);
    expect(entry.table).toBe('company_settings');
    expect(entry.id).toBeNull();
    expect(entry.row).toEqual({
      name: 'Deneme Perde',
      address: 'Çarşı 5',
      phone: '0212 000 00 00',
      logo: 'data:image/png;base64,AAAA',
      tax_office: 'Deneme VD',
      tax_number: '0000000000',
      fabric_allowance_cm: 20,
      min_plise_m2: 1,
      min_mechanical_m2: 0.8,
      quantity_round_step: 0.1,
      ribbon_spacing_cm: 5,
      delivery_reminder_days: 2,
    });
  });

  it('boş firma adı null gider (sunucu mevcut adı korur); boş metin null\'a çevrilmez, diğer alanlarda korunur', () => {
    const [blank] = entriesOf('shop_settings', { ...FIXTURE.shop_settings[0], shop_name: '  ' });
    expect(blank.row.name).toBeNull();
    const [none] = entriesOf('shop_settings', { ...FIXTURE.shop_settings[0], shop_name: null, shop_address: '' });
    expect(none.row.name).toBeNull();
    expect(none.row.address).toBe('');
    const [note] = entriesOf('orders', { ...FIXTURE.orders[0], note: '' });
    expect(note.row.note).toBe('');
  });

  it('boş ölçü null kalır, 0 olmaz (kural 1)', () => {
    const [segment] = entriesOf('width_segments', FIXTURE.width_segments[1]);
    expect(segment.row.width).toBeNull();
    const back = fromCloud(asPulled([segment], false)).width_segments?.[0].row as { width: number | null };
    expect(back.width).toBeNull();
  });

  it('firm_id gönderilmez, company_id yerele yazılmaz', () => {
    for (const table of TABLES) {
      for (const entry of entriesOf(table, FIXTURE[table][0])) {
        expect(entry.row).not.toHaveProperty('firm_id');
        expect(entry.row).not.toHaveProperty('company_id');
      }
    }
    const local = fromCloud(asPulled(entriesOf('customers', FIXTURE.customers[0]), false)).customers?.[0].row as object;
    expect(Object.keys(local).sort()).toEqual([...TABLE_COLUMNS.customers].sort());
  });
});

describe('bozuk veri: satır invalid sayılır, gönderilmez', () => {
  it('bozuk JSON metni (canlı satır)', () => {
    for (const [table, column] of [
      ['product_layers', 'options'],
      ['order_contracts', 'snapshot'],
      ['order_contracts', 'customer_signature'],
      ['order_contracts', 'seller_signature'],
    ] as const) {
      const row = { ...(FIXTURE[table][0] as object), [column]: '{bozuk' };
      const result = toCloud(table, row as never, INDEX);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.detail).toContain(column);
    }
  });

  it('boş JSON metni canlı satırda invalid; silinmişte kabul', () => {
    const live = toCloud('order_contracts', { ...FIXTURE.order_contracts[0], snapshot: '' }, INDEX);
    expect(live.ok).toBe(false);
    const gone = toCloud('order_contracts', { ...FIXTURE.order_contracts[0], snapshot: '', deleted: 1 }, INDEX);
    expect(gone.ok).toBe(true);
  });
});

describe('order_id türetme', () => {
  it('pencere, parça, katman, aksesuar ve rustik ataması doğru siparişe bağlanır', () => {
    const cases: [TableName, TableRowMap[TableName]][] = [
      ['windows', FIXTURE.windows[0]],
      ['width_segments', FIXTURE.width_segments[0]],
      ['product_layers', FIXTURE.product_layers[0]],
      ['layer_addons', FIXTURE.layer_addons[0]],
      ['rustik_attachments', FIXTURE.rustik_attachments[0]],
    ];
    for (const [table, row] of cases) {
      const entries = entriesOf(table, row);
      for (const entry of entries) expect(entry.row.order_id).toBe(IDS.order);
    }
  });

  it('ikinci sipariş: harita neyi gösteriyorsa o', () => {
    const other = emptyOrderIdIndex();
    other.windows.set(IDS.window, IDS.order2);
    expect(entriesOf('windows', FIXTURE.windows[0], other)[0].row.order_id).toBe(IDS.order2);
  });

  it('yerelde order_id olan tablolar satırdakini kullanır', () => {
    for (const table of ['rooms', 'order_items', 'order_payments', 'order_contracts'] as const) {
      expect(entriesOf(table, FIXTURE[table][0], emptyOrderIdIndex())[0].row.order_id).toBe(IDS.order);
    }
  });

  it('haritada olmayan satır invalid (sunucuya gitmez)', () => {
    const result = toCloud('windows', FIXTURE.windows[0], emptyOrderIdIndex());
    expect(result).toEqual({ ok: false, detail: 'order_id bulunamadı (windows)' });
    expect(toCloud('product_layers', FIXTURE.product_layers[0], emptyOrderIdIndex()).ok).toBe(false);
  });

  it('cloud tablolarına gitmeyen siparişsiz tablolar order_id taşımaz', () => {
    for (const table of ['customers', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses'] as const) {
      for (const entry of entriesOf(table, FIXTURE[table][0], emptyOrderIdIndex())) expect(entry.row).not.toHaveProperty('order_id');
    }
  });
});

describe('çekme: fiyat birleştirme ve yerele uygulama', () => {
  it('fiyat satırı eksikse fiyat null olur, ana satır yine gelir', () => {
    const entries = entriesOf('product_layers', FIXTURE.product_layers[0]).filter((entry) => entry.table === 'product_layers');
    const row = fromCloud(asPulled(entries, false)).product_layers?.[0].row as { unit_price: number | null };
    expect(row.unit_price).toBeNull();
  });

  it('ana satırı olmayan fiyat satırı yok sayılır', () => {
    const entries = entriesOf('product_layers', FIXTURE.product_layers[0]).filter((entry) => entry.table === 'layer_prices');
    expect(fromCloud(asPulled(entries, false)).product_layers).toBeUndefined();
  });

  it('boş tablolar ve company_settings: null ise shop_settings satırı yok', () => {
    expect(fromCloud({ cursor: '5', company_settings: null, tables: { customers: [] } })).toEqual({});
  });

  it('tam sarmal: yerel -> bulut -> yeni cihaz (boş yerel) -> aynı yerel veri; kumaş last_used_at yerelde korunur', () => {
    const source = openNodeDb();
    migrate(source);
    seedFixture(source);
    const target = openNodeDb();
    migrate(target);

    const entries: CloudEntry[] = [];
    const orderIds = loadOrderIdIndex(source);
    const order: TableName[] = ['customers', 'fabrics', 'pleat_types', 'product_variants', 'contract_clauses', 'shop_settings', 'orders', 'rooms', 'windows', 'width_segments', 'product_layers', 'rustik_attachments', 'layer_addons', 'order_items', 'order_payments', 'order_contracts'];
    for (const table of order) {
      for (const row of FIXTURE[table]) entries.push(...entriesOf(table, row, orderIds));
    }
    const pulled = fromCloud(asPulled(entries, true));
    const changed = applyPulledRows(target, pulled, '2026-11-30T12:00:00.000Z');
    expect(changed).toBe(TABLES.reduce((sum, table) => sum + FIXTURE[table].length, 0));

    // yeni cihazda bütün satırlar işaretsiz ve içerik aynı (kumaşın last_used_at'i bu cihazda yok)
    for (const table of TABLES) {
      const columns = (TABLE_COLUMNS[table] as readonly string[]).join(', ');
      const targetRows = target.all<Record<string, unknown>>(`SELECT ${columns} FROM ${table} ORDER BY id`);
      const expected = [...FIXTURE[table]].map((row) => expectedAfterTrip(table, row)).sort((a, b) => ((a as { id: string }).id < (b as { id: string }).id ? -1 : 1));
      expect(targetRows).toEqual(expected);
    }
    expect(target.all('SELECT id FROM customers WHERE sync_pending = 1')).toEqual([]);

    // aynı veriyi kaynak cihaza çekmek: hiçbir şey değişmez, last_used_at yerinde kalır
    clearPending(source);
    expect(applyPulledRows(source, pulled, '2026-11-30T13:00:00.000Z')).toBe(0);
    expect(source.all('SELECT last_used_at FROM fabrics')).toEqual([{ last_used_at: FIXTURE.fabrics[0].last_used_at }]);
  });
});
