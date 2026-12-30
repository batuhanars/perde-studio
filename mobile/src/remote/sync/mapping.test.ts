import { applyPulledRows } from '../../persistence/applyRowOps';
import { migrate } from '../../persistence/migrations';
import { TABLE_COLUMNS, type TableName, type TableRowMap } from '@shared/persistence/rows';
import { openNodeDb } from '../../persistence/testing/nodeDb';
import { clearPending, FIXTURE, IDS, NOW, seedFixture } from '../../persistence/testing/syncFixture';
import { fromCloud, toCloud, type CloudEntry, type CloudRow, type CloudTable, type PulledPayload } from '@shared/sync/mapping';

// Senkron K4b-2 / K4b2-3: eşleme gidiş-dönüşü, 22 tablo (16 ana + 6 fiyat; test 5). Yerel yapı bulutla bire bir (v27).

const TABLES = Object.keys(FIXTURE) as TableName[];

function entriesOf(table: TableName, row: TableRowMap[TableName]): CloudEntry[] {
  const result = toCloud(table, row as never);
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
  it('fixture 23 tablonun hepsini kapsar', () => {
    expect(TABLES).toHaveLength(23);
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
  it('orders -> orders (fiyatsız, tek satır); order_prices -> order_prices (aynı id, order_id = id)', () => {
    const main = entriesOf('orders', FIXTURE.orders[0]);
    expect(main).toHaveLength(1);
    expect(main[0].table).toBe('orders');
    expect(Object.keys(main[0].row).sort()).toEqual(
      ['archived_at', 'cancelled_at', 'completed_at', 'completion_kind', 'customer_id', 'installation_on', 'installation_time', 'on_hold_at', 'on_hold_note', 'deposit_on', 'deleted', 'delivery_date', 'id', 'locked_at', 'model_no', 'note', 'number', 'order_date', 'payment_terms', 'status'].sort(),
    );
    const price = entriesOf('order_prices', FIXTURE.order_prices[0])[0];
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
    const [main] = entriesOf('product_layers', FIXTURE.product_layers[0]);
    expect(main.row.quantity_manual).toBe(true);
    expect(main.row.included).toBe(true);
    expect(main.table).toBe('product_layers');
    expect(main.row.order_id).toBe(IDS.order);
    expect(main.row).not.toHaveProperty('unit_price');
    expect(entriesOf('layer_prices', FIXTURE.layer_prices[0])[0]).toMatchObject({
      table: 'layer_prices',
      row: { id: IDS.layerTul, order_id: IDS.order, unit_price: 99.99 },
    });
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

  it('fabrics (last_used_at gitmez) ve fabric_prices (unit_price, price_updated_at) ayrı satırlar', () => {
    const [main] = entriesOf('fabrics', FIXTURE.fabrics[0]);
    expect(main.row).not.toHaveProperty('last_used_at');
    expect(main.row).not.toHaveProperty('unit_price');
    expect(main.row).not.toHaveProperty('price_updated_at');
    expect(entriesOf('fabric_prices', FIXTURE.fabric_prices[0])[0]).toEqual({
      table: 'fabric_prices',
      id: IDS.fabric,
      row: { id: IDS.fabric, unit_price: 120.5, price_updated_at: '2026-11-20T08:00:00.000Z', deleted: false },
    });
  });

  it('brands (Teslim Revize BB): aynı adlı bulut tablosu, kumaş satırı brand_id taşır; marka kayıtları kumaştan ÖNCE çekilir', () => {
    const [brand] = entriesOf('brands', FIXTURE.brands[0]);
    expect(brand).toEqual({
      table: 'brands',
      id: IDS.brand,
      row: {
        id: IDS.brand,
        name: 'Marka',
        supplier_name: 'Örnek Tedarik Ltd.',
        phone: '0500 000 00 01',
        email: null,
        address: null,
        note: 'Deneme',
        created_at: NOW,
        archived_at: null,
        deleted: false,
      },
    });
    const [fabric] = entriesOf('fabrics', FIXTURE.fabrics[0]);
    expect(fabric.row.brand_id).toBe(IDS.brand);

    const pulled = fromCloud(asPulled([...entriesOf('fabrics', FIXTURE.fabrics[0]), ...entriesOf('brands', FIXTURE.brands[0])], false));
    expect(Object.keys(pulled).indexOf('brands')).toBeLessThan(Object.keys(pulled).indexOf('fabrics'));
    expect(pulled.fabrics![0].row.brand_id).toBe(IDS.brand);
  });

  it('eski biçimli çekme (sunucuda brand_id sütunu yok / marka tablosu yok): kumaş brand_id null gelir, çökmez', () => {
    const [fabric] = entriesOf('fabrics', FIXTURE.fabrics[0]);
    const { brand_id: _dropped, ...legacyRow } = fabric.row;
    const pulled = fromCloud(asPulled([{ ...fabric, row: legacyRow }], false));
    expect(pulled.fabrics![0].row.brand_id).toBeNull();
    expect(pulled.brands).toBeUndefined();
  });

  it('bilinmeyen tablo anahtarı ve bilinmeyen sütun çekmede yok sayılır', () => {
    const payload = asPulled(entriesOf('fabrics', FIXTURE.fabrics[0]), false);
    (payload.tables as Record<string, unknown[]>).gelecek_tablo = [{ id: 'x', deleted: false }];
    payload.tables.fabrics![0] = { ...payload.tables.fabrics![0], gelecek_sutun: 'x' };
    const pulled = fromCloud(payload);
    expect(Object.keys(pulled)).toEqual(['fabrics']);
    expect(pulled.fabrics![0].row).not.toHaveProperty('gelecek_sutun');
  });

  it('variant_prices, order_item_prices ve addon_prices aynı adlı bulut tablosuna gider', () => {
    expect(entriesOf('variant_prices', FIXTURE.variant_prices[0])[0]).toMatchObject({
      table: 'variant_prices',
      row: { id: IDS.variant, unit_price: 80 },
    });
    expect(entriesOf('order_item_prices', FIXTURE.order_item_prices[0])[0]).toMatchObject({
      table: 'order_item_prices',
      row: { id: IDS.item, order_id: IDS.order, unit_price: 15.25 },
    });
    expect(entriesOf('addon_prices', FIXTURE.addon_prices[0])[0]).toMatchObject({
      table: 'addon_prices',
      row: { id: IDS.addon, order_id: IDS.order, unit_price: 5.5 },
    });
  });

  it('her yerel tablo (shop_settings hariç) tek bulut satırı, aynı ad, aynı id', () => {
    for (const table of TABLES.filter((name) => name !== 'shop_settings')) {
      const entries = entriesOf(table, FIXTURE[table][0]);
      expect(entries).toHaveLength(1);
      expect(entries[0].table).toBe(table);
      expect(entries[0].id).toBe(FIXTURE[table][0].id);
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
      const result = toCloud(table, row as never);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.detail).toContain(column);
    }
  });

  it('boş JSON metni canlı satırda invalid; silinmişte kabul', () => {
    const live = toCloud('order_contracts', { ...FIXTURE.order_contracts[0], snapshot: '' });
    expect(live.ok).toBe(false);
    const gone = toCloud('order_contracts', { ...FIXTURE.order_contracts[0], snapshot: '', deleted: 1 });
    expect(gone.ok).toBe(true);
  });
});

describe('order_id yerel satırdan gelir (v27: harita ve türetme yok)', () => {
  it('sipariş altı bütün tablolar order_id\'yi satırdaki değerle gönderir', () => {
    const scoped = ['rooms', 'windows', 'width_segments', 'product_layers', 'layer_addons', 'rustik_attachments', 'order_items', 'order_payments', 'order_contracts', 'order_prices', 'layer_prices', 'addon_prices', 'order_item_prices'] as const;
    for (const table of scoped) {
      expect(entriesOf(table, FIXTURE[table][0])[0].row.order_id).toBe(IDS.order);
    }
  });

  it('ikinci sipariş: satırdaki order_id ne ise o gider', () => {
    expect(entriesOf('windows', { ...FIXTURE.windows[0], order_id: IDS.order2 })[0].row.order_id).toBe(IDS.order2);
  });

  it('siparişsiz tablolar order_id taşımaz', () => {
    for (const table of ['customers', 'fabrics', 'fabric_prices', 'pleat_types', 'product_variants', 'variant_prices', 'contract_clauses', 'orders'] as const) {
      for (const entry of entriesOf(table, FIXTURE[table][0])) expect(entry.row).not.toHaveProperty('order_id');
    }
  });
});

describe('çekme: tablo tablo yerele uygulama', () => {
  it('fiyat satırı kendi yerel tablosuna gider (ana satırla birleştirilmez)', () => {
    const entries = entriesOf('layer_prices', FIXTURE.layer_prices[0]);
    const pulled = fromCloud(asPulled(entries, false));
    expect(Object.keys(pulled)).toEqual(['layer_prices']);
    expect(pulled.layer_prices?.[0].row).toStrictEqual(FIXTURE.layer_prices[0]);
  });

  it('fiyat satırının boş fiyatı null kalır (0 olmaz)', () => {
    const [entry] = entriesOf('layer_prices', FIXTURE.layer_prices[1]);
    expect(entry.row.unit_price).toBeNull();
    const row = fromCloud(asPulled([entry], false)).layer_prices?.[0].row as { unit_price: number | null };
    expect(row.unit_price).toBeNull();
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
    for (const table of TABLES) {
      for (const row of FIXTURE[table]) entries.push(...entriesOf(table, row));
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
