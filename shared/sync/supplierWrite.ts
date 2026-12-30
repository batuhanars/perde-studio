import type { Supplier } from '../domain/supplier';
import type { CloudRow, PulledPayload } from './mapping';
import type { PushPayload } from './pushPayload';

/**
 * Tedarikçi satırları (TD; web paneli ve tablet TT1). Tabletin yerel şemasında `suppliers` ve `brands.supplier_id` YOKTUR:
 * bu yüzden `toCloud` / `fromCloud` yolundan geçmez, bulut satırıyla doğrudan okunur ve yazılır.
 */

export interface SupplierData {
  suppliers: Supplier[];
  /** Marka kimliği → bağlı tedarikçi kimliği (silinmemiş markalar). */
  brandSupplierIds: Map<string, string>;
}

const text = (value: unknown): string | null => (typeof value === 'string' ? value : null);

function isoOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? value : new Date(time).toISOString();
}

export function supplierDataFromPull(payload: PulledPayload): SupplierData {
  const suppliers = (payload.tables.suppliers ?? [])
    .filter((row) => row.deleted !== true)
    .map(
      (row): Supplier => ({
        id: row.id as string,
        name: (row.name as string) ?? '',
        contactName: text(row.contact_name),
        phone: text(row.phone),
        email: text(row.email),
        address: text(row.address),
        taxOffice: text(row.tax_office),
        taxNumber: text(row.tax_number),
        note: text(row.note),
        createdAt: isoOrNull(row.created_at) ?? '',
        archivedAt: isoOrNull(row.archived_at),
      }),
    );
  const brandSupplierIds = new Map<string, string>();
  for (const brand of payload.tables.brands ?? []) {
    if (brand.deleted !== true && typeof brand.supplier_id === 'string') brandSupplierIds.set(brand.id as string, brand.supplier_id);
  }
  return { suppliers, brandSupplierIds };
}

export function supplierCloudRow(supplier: Supplier): CloudRow {
  return {
    id: supplier.id,
    name: supplier.name,
    contact_name: supplier.contactName,
    phone: supplier.phone,
    email: supplier.email,
    address: supplier.address,
    tax_office: supplier.taxOffice,
    tax_number: supplier.taxNumber,
    note: supplier.note,
    created_at: supplier.createdAt,
    archived_at: supplier.archivedAt,
    deleted: false,
  };
}

/** Yeni ya da düzenlenen tedarikçi: var olan satıra yalnız değişen sütunlar gider. Değişiklik yoksa boş yük. */
export function supplierPayload(supplier: Supplier, previous?: Supplier): PushPayload {
  const next = supplierCloudRow(supplier);
  if (previous === undefined) return { tables: { suppliers: [next] } };
  const before = supplierCloudRow(previous);
  const changed = Object.entries(next).filter(([column, value]) => column !== 'id' && before[column] !== value);
  if (changed.length === 0) return { tables: {} };
  return { tables: { suppliers: [{ id: supplier.id, ...Object.fromEntries(changed) }] } };
}

/** Markası olmayan tedarikçiyi siler (yumuşak silme; kişisel alanları sunucu boşaltır). */
export function supplierDeletePayload(supplier: Supplier): PushPayload {
  return { tables: { suppliers: [{ id: supplier.id, deleted: true }] } };
}

/** Marka yüküne tedarikçi bağını ekler: marka satırı yükte varsa ona, yoksa yalnız `id` + `supplier_id`. Girdi değişmez. */
export function withSupplierLink(payload: PushPayload, brandId: string, supplierId: string | null): PushPayload {
  const rows = payload.tables.brands ?? [];
  const brands = rows.some((row) => row.id === brandId)
    ? rows.map((row) => (row.id === brandId ? { ...row, supplier_id: supplierId } : row))
    : [...rows, { id: brandId, supplier_id: supplierId }];
  return { ...payload, tables: { ...payload.tables, brands } };
}
