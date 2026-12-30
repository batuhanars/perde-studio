/**
 * Firmanın bütün verisinin Excel modeli (Dışa Aktar contract DA1). Saf; `accountingExport`un hücre biçimini
 * kullanır. Geri yüklenebilir bir yedek DEĞİLDİR: logo, imza, çizim, kullanıcı kimliği ve uuid yazılmaz.
 * Hiçbir tutar ya da durum burada hesaplanmaz: hepsi Özet ve Muhasebe'nin ortak fonksiyonlarından gelir.
 * Girilmemiş ölçü/fiyat boş hücredir, `0` değil. Metin hücreleri `String` tipinde: `=` ile başlayan ad formül olmaz.
 */

import { istanbulDayKey } from '../domain/accountAccess';
import { orderDay } from '../domain/archiveSearch';
import { CATALOG_CATEGORIES, catalogCategoryInfo, type Fabric } from '../domain/catalog';
import { isArchived } from '../domain/customer';
import { layerSize } from '../domain/document';
import { isOrderCancelled, orderBadge, type Order } from '../domain/order';
import { itemTotal, orderMoney, summaryLayerGroup, type SummaryRow } from '../domain/orderSummary';
import { roundMoney } from '../domain/pricing';
import { chainSuffix, isIncluded, productLayerLabels } from '../domain/product';
import { collectionsInRange } from '../domain/report';
import { supplierRows } from '../domain/supplier';
import { supplyStatusLabel } from '../domain/supplyStatus';
import type { FabricUnit, QuantityUnit } from '../domain/types';
import { fileNamePart } from '../lib/fileName';
import type { PersistedState } from '../persistence/buildState';
import type { SupplierData } from '../sync/supplierWrite';
import { balanceMoney, bold, date, integer, money, PAYMENT_KIND_LABELS, text, type AccountingCell, type AccountingSheet } from './accountingExport';

const UNIT_LABELS: Readonly<Record<QuantityUnit | FabricUnit, string>> = { mt: 'mt', m2: 'm²', adet: 'adet' };
/** Ödemeler sayfasında iptal edilmiş işin parası işaretlenir: Muhasebe'de hiçbir toplama girmez. */
const CANCELLED_SUFFIX = ' (iptal iş)';
const ALL_DAYS = { from: '0000-01-01', to: '9999-12-31' };

const number = (value: number | null): AccountingCell => (value === null ? null : { value, type: Number });
const optionalMoney = (value: number | null): AccountingCell => (value === null ? null : money(roundMoney(value)));
const yesNo = (value: boolean): AccountingCell => text(value ? 'Evet' : 'Hayır');
/** Zaman damgası (ISO) → İstanbul günü; bozuk ya da boşsa boş hücre. */
function timeDay(iso: string | null): AccountingCell {
  const ms = iso === null ? Number.NaN : Date.parse(iso);
  return Number.isNaN(ms) ? null : date(istanbulDayKey(ms));
}

function sheet(name: string, columns: [string, number][], rows: AccountingCell[][]): AccountingSheet {
  return {
    sheet: name,
    columns: columns.map(([, width]) => ({ width })),
    stickyRowsCount: 1,
    data: [columns.map(([header]) => bold(header)), ...rows],
  };
}

const byText = (a: string, b: string) => a.localeCompare(b, 'tr');

function customerSheet(state: PersistedState): AccountingSheet {
  const jobCounts = new Map<string, number>();
  for (const order of state.orders) jobCounts.set(order.customerId, (jobCounts.get(order.customerId) ?? 0) + 1);
  const rows = [...state.customers]
    .sort((a, b) => byText(a.name, b.name))
    .map((customer) => [
      text(customer.name),
      text(customer.phone),
      text(customer.address),
      integer(jobCounts.get(customer.id) ?? 0),
      timeDay(customer.createdAt),
      yesNo(isArchived(customer)),
    ]);
  return sheet('Müşteriler', [['Ad', 28], ['Telefon', 16], ['Adres', 40], ['İş Sayısı', 10], ['Kayıt Tarihi', 13], ['Arşivde mi', 11]], rows);
}

type NameOf = (customerId: string) => string | null;

function jobSheet(orders: readonly Order[], nameOf: NameOf): AccountingSheet {
  const rows = orders.map((order) => {
    const totals = orderMoney(order);
    return [
      integer(order.number),
      text(nameOf(order.customerId)),
      date(orderDay(order.orderDate)),
      date(order.deliveryDate),
      text(orderBadge(order).label),
      timeDay(order.completedAt),
      money(totals.grandTotal),
      money(roundMoney(totals.deposit + totals.paymentsTotal)),
      balanceMoney(totals),
      text(order.modelNo),
      text(order.note),
      yesNo(isArchived(order)),
    ];
  });
  return sheet(
    'İşler',
    [['İş No', 9], ['Müşteri', 28], ['İş Tarihi', 13], ['Teslim', 13], ['Durum', 17], ['Tamamlanma', 13], ['Genel Toplam', 15], ['Ödenen', 15], ['Kalan', 15], ['Model No', 14], ['Not', 40], ['Arşivde mi', 11]],
    rows
  );
}

interface ProductRow {
  room: string | null;
  window: number | null;
  type: string;
  brand: string | null;
  model: string | null;
  color: string | null;
  width: number | null;
  height: number | null;
  quantity: number | null;
  unit: QuantityUnit | FabricUnit;
  unitPrice: number | null;
  total: number | null;
  status: string;
  included: boolean;
  note: string | null;
}

/** Siparişin ürün satırları, ölçü ekranı sırasıyla: katman, ek kalemleri; en sonda aksesuarlar. */
function productRows(order: Order, state: PersistedState, fabrics: ReadonlyMap<string, Fabric>): ProductRow[] {
  const rows: ProductRow[] = [];
  for (const room of order.rooms) {
    for (const win of room.windows) {
      const labels = productLayerLabels(win.productLayers);
      win.productLayers.forEach((layer, index) => {
        const label = `${labels[index]}${chainSuffix(layer)}`;
        const group = summaryLayerGroup(layer, label, labels[index], state.fabrics, state.pleatTypes, state.productVariants);
        const fabric = layer.pricing.fabricId === null ? undefined : fabrics.get(layer.pricing.fabricId);
        const size = layerSize(layer, win);
        const shared = { room: room.name, window: win.sortIndex + 1, included: isIncluded(layer) };
        const fromRow = (row: SummaryRow) => ({
          quantity: row.quantity,
          unit: row.unit,
          unitPrice: row.unitPrice,
          total: row.total,
          status: supplyStatusLabel(row.supplyStatus),
        });
        rows.push({
          ...shared,
          ...fromRow(group.base),
          type: label,
          brand: fabric?.brand ?? null,
          model: fabric?.model ?? null,
          color: fabric?.color ?? null,
          width: size.width,
          height: size.height,
          note: layer.note,
        });
        for (const addon of group.addons) {
          rows.push({ ...shared, ...fromRow(addon), type: `${group.label} · Ek kalem`, brand: null, model: addon.fabricName, color: null, width: null, height: null, note: null });
        }
      });
    }
  }
  for (const item of order.items) {
    rows.push({
      room: null,
      window: null,
      type: 'Aksesuar',
      brand: null,
      model: item.name,
      color: null,
      width: null,
      height: null,
      quantity: item.quantity,
      unit: item.unit,
      unitPrice: item.unitPrice,
      total: itemTotal(item),
      status: supplyStatusLabel(item.supplyStatus),
      included: true,
      note: null,
    });
  }
  return rows;
}

function productSheet(orders: readonly Order[], state: PersistedState, nameOf: NameOf): AccountingSheet {
  const fabrics = new Map(state.fabrics.map((fabric) => [fabric.id, fabric]));
  const rows = orders.flatMap((order) =>
    productRows(order, state, fabrics).map((row) => [
      integer(order.number),
      text(nameOf(order.customerId)),
      text(row.room),
      number(row.window),
      text(row.type),
      text(row.brand),
      text(row.model),
      text(row.color),
      number(row.width),
      number(row.height),
      number(row.quantity),
      text(UNIT_LABELS[row.unit]),
      optionalMoney(row.unitPrice),
      optionalMoney(row.total),
      text(row.status),
      yesNo(row.included),
      text(row.note),
    ])
  );
  return sheet(
    'Ürünler',
    [['İş No', 9], ['Müşteri', 28], ['Oda', 14], ['Pencere', 9], ['Tür', 24], ['Marka', 16], ['Model', 20], ['Renk', 14], ['En (cm)', 9], ['Boy (cm)', 9], ['Miktar', 9], ['Birim', 7], ['Birim Fiyat', 13], ['Tutar', 13], ['Sipariş Durumu', 17], ['İşe Dahil', 10], ['Not', 40]],
    rows
  );
}

function paymentSheet(orders: readonly Order[], nameOf: NameOf): AccountingSheet {
  const rows = orders
    .flatMap((order) =>
      collectionsInRange(order, orderMoney(order), ALL_DAYS).map((entry) => ({ order, entry }))
    )
    .sort((a, b) => a.entry.day.localeCompare(b.entry.day) || a.order.number - b.order.number)
    .map(({ order, entry }) => [
      integer(order.number),
      text(nameOf(order.customerId)),
      date(entry.day),
      text(`${PAYMENT_KIND_LABELS[entry.kind]}${isOrderCancelled(order) ? CANCELLED_SUFFIX : ''}`),
      money(entry.amount),
    ]);
  return sheet('Ödemeler', [['İş No', 9], ['Müşteri', 28], ['Tarih', 13], ['Tür', 18], ['Tutar', 15]], rows);
}

function catalogSheet(state: PersistedState): AccountingSheet {
  const rank = new Map(CATALOG_CATEGORIES.map((info, index) => [info.category, index]));
  const rows = [...state.fabrics]
    .sort((a, b) => (rank.get(a.category) ?? 0) - (rank.get(b.category) ?? 0) || byText(a.brand, b.brand) || byText(a.model, b.model) || byText(a.color ?? '', b.color ?? ''))
    .map((fabric) => [
      text(catalogCategoryInfo(fabric.category).label),
      text(fabric.brand),
      text(fabric.model),
      text(fabric.color),
      text(UNIT_LABELS[fabric.unit]),
      optionalMoney(fabric.unitPrice),
      timeDay(fabric.priceUpdatedAt),
      yesNo(isArchived(fabric)),
    ]);
  return sheet('Katalog', [['Bölüm', 14], ['Marka', 18], ['Model', 24], ['Renk', 16], ['Birim', 7], ['Birim Fiyat', 13], ['Güncelleme', 13], ['Arşivde mi', 11]], rows);
}

/** Tedarikçiler (TD): yalnız panelde durur, `PersistedState` dışından gelir. */
function supplierSheet(state: PersistedState, data: SupplierData): AccountingSheet {
  const rows = supplierRows(data.suppliers, state.brands, data.brandSupplierIds).map(({ supplier, brandCount }) => [
    text(supplier.name),
    text(supplier.contactName),
    text(supplier.phone),
    text(supplier.email),
    text(supplier.address),
    text(supplier.taxOffice),
    text(supplier.taxNumber),
    text(supplier.note),
    integer(brandCount),
    yesNo(supplier.archivedAt !== null),
  ]);
  return sheet('Tedarikçiler', [['Ad', 28], ['Yetkili', 20], ['Telefon', 16], ['E-posta', 24], ['Adres', 40], ['Vergi Dairesi', 18], ['Vergi No', 14], ['Not', 30], ['Marka Sayısı', 12], ['Arşivde mi', 11]], rows);
}

export function companyExportSheets(state: PersistedState, suppliers?: SupplierData): AccountingSheet[] {
  const names = new Map(state.customers.map((customer) => [customer.id, customer.name]));
  const nameOf: NameOf = (id) => names.get(id) ?? null;
  const orders = [...state.orders].sort((a, b) => a.number - b.number);
  const sheets = [customerSheet(state), jobSheet(orders, nameOf), productSheet(orders, state, nameOf), paymentSheet(orders, nameOf), catalogSheet(state)];
  return suppliers === undefined ? sheets : [...sheets, supplierSheet(state, suppliers)];
}

/** `<firma>-Veriler-<gün>.xlsx`; firma adı boşsa o parça düşer. */
export function companyExportFileName(company: string | null, day: string): string {
  return `${[fileNamePart(company), 'Veriler', day].filter((part) => part !== '').join('-')}.xlsx`;
}
