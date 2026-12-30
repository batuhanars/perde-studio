import type { OrderContractRow, TableName, TableRowEntry } from './rows';

/**
 * Tombstone yazılırken aynı `UPDATE`te temizlenen kişisel alanlar (Teslim S2). Tombstone yalnız kimlik ve
 * silinme bilgisini taşır; TC, imza, sözleşme görüntüsü, müşteri adı/telefonu satırda ve `VACUUM INTO`
 * yedeğinde kalmaz. `NULL` yazılamayan `NOT NULL` sütunlar boş metne çekilir. Listede olmayan tablolar
 * bugünkü gibi yalnız `deleted = 1` olur. Migration v18 aynı eşlemeyi elle yazar (yayınlanmış migration kodu import etmez).
 *
 * Teslim Revize V5: serbest metin sütunları da eklendi (oda adı, pencere / parça / perde notu, aksesuar adı, model no).
 * Migration v19 aynı eşlemeyi bir kez eski silinmiş satırlara uygular. Canlı satıra dokunulmaz; geri alınan (dirilen)
 * satırı upsert bütün sütunlarıyla yeniden yazdığı için metin geri gelir.
 */
export const TOMBSTONE_PURGE: Partial<Record<TableName, Readonly<Record<string, '' | null>>>> = {
  order_contracts: {
    snapshot: '',
    customer_signature: null,
    customer_signed_at: null,
    seller_signature: null,
    seller_signed_at: null,
    customer_national_id: null,
    reopened_at: null,
  },
  customers: { name: '', phone: null, address: null },
  orders: { note: null, payment_terms: null, model_no: null, on_hold_note: null },
  rooms: { name: '' },
  windows: { note: null },
  width_segments: { note: null },
  product_layers: { note: null },
  order_items: { name: '' },
};

/** Sözleşme kaydının tombstone satırı (kilit açılırken imzalar silinirse): kimlik + silinmişlik, kişisel alanlar boş. */
export function contractTombstoneRow(orderId: string): TableRowEntry & { deleted: 1 } {
  return {
    table: 'order_contracts',
    id: orderId,
    row: { id: orderId, order_id: orderId, ...(TOMBSTONE_PURGE.order_contracts as OrderContractPurge) },
    deleted: 1,
  };
}

type OrderContractPurge = Pick<OrderContractRow, 'snapshot' | 'customer_signature' | 'customer_signed_at' | 'seller_signature' | 'seller_signed_at' | 'customer_national_id' | 'reopened_at'>;

/**
 * Var olan bir satırın tombstone hali (Web D3): `deleted = 1` + `TOMBSTONE_PURGE` sütunları boşaltılmış, `before` olarak
 * canlı satır verilir; push yükünde yalnız `deleted` ve boşaltılan sütunlar gider (tabletin tombstone'uyla aynı sonuç).
 */
export function tombstoneEntryOf(entry: TableRowEntry): TableRowEntry & { deleted: 1; before: TableRowEntry['row']; beforeDeleted: 0 } {
  const purge = TOMBSTONE_PURGE[entry.table] ?? {};
  return { ...entry, row: { ...entry.row, ...purge }, deleted: 1, before: entry.row, beforeDeleted: 0 } as TableRowEntry & { deleted: 1; before: TableRowEntry['row']; beforeDeleted: 0 };
}
