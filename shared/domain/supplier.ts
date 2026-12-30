import { foldTurkish } from './customer';
import { NATIONAL_ID_LENGTH } from './nationalId';
import { emailError } from './brandWrite';
import { compareTurkish, normalizeOptionalText } from '../lib/text';
import type { Brand } from './brand';

/**
 * Tedarikçi (TD): perdeci firma ve vergi bilgisini bir kez kaydeder, birden çok marka aynı tedarikçiye bağlanır.
 * Yönetim web panelinde ve tablette (TT1); yerel şemaya ve senkrona girmez, sunucudan okunur. Bağlı markanın `supplierName` / telefon / e-posta / adres alanlarını
 * sunucu tedarikçiden aynalar. Vergi bilgisi hiçbir belgeye basılmaz. Saf: depo ve ağ yok.
 */
export interface Supplier {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  taxOffice: string | null;
  taxNumber: string | null;
  note: string | null;
  createdAt: string;
  archivedAt: string | null;
}

export interface SupplierInput {
  name: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  taxOffice: string;
  taxNumber: string;
  note: string;
}

export const TAX_NUMBER_LENGTH = 10;

/** Girişten yalnız rakamları bırakır, en çok 11 hane (TCKN). */
export function filterTaxNumberInput(text: string): string {
  return text.replace(/[^0-9]/g, '').slice(0, NATIONAL_ID_LENGTH);
}

/** Boş, 10 hane (VKN) ya da 11 hane (TCKN). */
export function isTaxNumberValid(value: string): boolean {
  return value === '' || (/^[0-9]+$/.test(value) && (value.length === TAX_NUMBER_LENGTH || value.length === NATIONAL_ID_LENGTH));
}

export type SupplierWriteError = 'empty' | 'email' | 'taxNumber';

export type SupplierWriteResult = { ok: true; supplier: Supplier; sameName: Supplier | null } | { ok: false; reason: SupplierWriteError };

/** Aynı katlanmış adlı başka tedarikçi (uyarı için; kayıt engellenmez, taşıma da çelişenleri ayrı tutar). */
function sameNamed(suppliers: readonly Supplier[], name: string, selfId: string): Supplier | null {
  const key = foldTurkish(name);
  return suppliers.find((supplier) => supplier.id !== selfId && foldTurkish(supplier.name.trim()) === key) ?? null;
}

function write(input: SupplierInput, base: Pick<Supplier, 'id' | 'createdAt' | 'archivedAt'>, existing: readonly Supplier[]): SupplierWriteResult {
  const name = input.name.trim();
  if (name === '') return { ok: false, reason: 'empty' };
  if (emailError(input.email)) return { ok: false, reason: 'email' };
  const taxNumber = input.taxNumber.trim();
  if (!isTaxNumberValid(taxNumber)) return { ok: false, reason: 'taxNumber' };
  const supplier: Supplier = {
    ...base,
    name,
    contactName: normalizeOptionalText(input.contactName),
    phone: normalizeOptionalText(input.phone),
    email: normalizeOptionalText(input.email),
    address: normalizeOptionalText(input.address),
    taxOffice: normalizeOptionalText(input.taxOffice),
    taxNumber: taxNumber === '' ? null : taxNumber,
    note: normalizeOptionalText(input.note),
  };
  return { ok: true, supplier, sameName: sameNamed(existing, name, base.id) };
}

export function createSupplier(input: SupplierInput, existing: readonly Supplier[], at: string, id: string): SupplierWriteResult {
  return write(input, { id, createdAt: at, archivedAt: null }, existing);
}

export function editSupplier(supplier: Supplier, input: SupplierInput, existing: readonly Supplier[]): SupplierWriteResult {
  return write(input, supplier, existing);
}

export interface SupplierRow {
  supplier: Supplier;
  brandCount: number;
}

/** Ada göre sıralı satırlar. `brandSupplierIds`: marka kimliği → tedarikçi kimliği (yalnız silinmemiş markalar sayılır). */
export function supplierRows(
  suppliers: readonly Supplier[],
  brands: readonly Brand[],
  brandSupplierIds: ReadonlyMap<string, string>,
): SupplierRow[] {
  const counts = new Map<string, number>();
  for (const brand of brands) {
    const id = brandSupplierIds.get(brand.id);
    if (id !== undefined) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...suppliers]
    .sort((a, b) => compareTurkish(a.name, b.name) || (a.id < b.id ? -1 : 1))
    .map((supplier) => ({ supplier, brandCount: counts.get(supplier.id) ?? 0 }));
}

/** Ad, yetkili, telefon ya da vergi numarasında arama (`foldTurkish`); `brandNames` verilirse bağlı marka adlarında da. */
export function filterSupplierRows(
  rows: readonly SupplierRow[],
  query: string,
  brandNames: (supplierId: string) => readonly string[] = () => [],
): SupplierRow[] {
  const needle = foldTurkish(query.trim());
  if (needle === '') return [...rows];
  return rows.filter(({ supplier }) =>
    [supplier.name, supplier.contactName, supplier.phone, supplier.taxNumber, ...brandNames(supplier.id)].some(
      (value) => value !== null && foldTurkish(value).includes(needle),
    ),
  );
}

/**
 * Birleştirmede tedarikçi (TD): çakışırsa kalan marka kazanır. Kalanın tedarikçisi ve kendi tedarikçi bilgisi
 * yoksa, katılanlardan (verilen sırayla) ilk bağlı olanınki devralınır. Yazılacak bağ yoksa `null`.
 */
export function mergedSupplierId(keep: Brand, joining: readonly Brand[], brandSupplierIds: ReadonlyMap<string, string>): string | null {
  if (brandSupplierIds.has(keep.id)) return null;
  if ([keep.supplierName, keep.phone, keep.email, keep.address].some((value) => value !== null && value !== '')) return null;
  for (const brand of joining) {
    const id = brandSupplierIds.get(brand.id);
    if (id !== undefined) return id;
  }
  return null;
}
