/**
 * Ürün Takibi yazımı (URUN_TAKIBI_CONTRACT §3): birden çok işin durum değişikliğinden tek push için satırlar, sunucu
 * reddinden sonra yazılan/yazılmayan ayrımı ve kullanıcı metinleri. Saf; tutuş ve ağ ekranın işi.
 */
import { formatOrderNumber, type Order } from '../domain/order';
import { applySupplyMarks, type SupplyMark } from '../domain/supplyMarking';
import { supplyStatusLabel, type SupplyStatus } from '../domain/supplyStatus';
import { orderChangeRows } from './orderRowsDiff';
import type { LocalRowEntry } from './pushPayload';

/** Sunucunun `rejected` satırı (bulut tablo adı + id). */
export interface SupplyRejection {
  table: string;
  id: string;
  reason: string;
}

/** Yazılamayan bir işin satırları: `held` = düzenleme başkasında. */
export interface SupplySkip {
  orderId: string;
  held: boolean;
  /** Etkilenen seçili satırlar (`SupplyTrackingRow.key`). */
  rows: string[];
}

const TABLES = { layer: 'product_layers', addon: 'layer_addons', item: 'order_items' } as const;

const cloudIdentity = ({ target }: SupplyMark): string => {
  const id = target.kind === 'item' ? target.itemId : target.kind === 'layer' ? target.layerId : target.addonId;
  return `${TABLES[target.kind]}:${id}`;
};

export function supplyMarkRows(orders: readonly Order[], marks: readonly SupplyMark[]): LocalRowEntry[] {
  return orders.flatMap((order) =>
    marks.some((mark) => mark.orderId === order.id) ? orderChangeRows(order, applySupplyMarks(order, marks)) : [],
  );
}

/** Değişikliklerin kapsadığı seçili satır sayısı (tür farkı kalemi ayrıca sayılmaz). */
export function supplyRowCount(marks: readonly SupplyMark[]): number {
  return new Set(marks.map((mark) => mark.row)).size;
}

/**
 * `blocked`: tutuşu alınamayan işler (hiç gönderilmedi). `rejected`: gönderilip sunucunun reddettiği satırlar.
 * Kalanı yazılmıştır.
 */
export function splitSupplyWrite(
  marks: readonly SupplyMark[],
  blocked: ReadonlySet<string>,
  rejected: readonly SupplyRejection[],
): { written: SupplyMark[]; skipped: SupplySkip[] } {
  const reasons = new Map(rejected.map((row) => [`${row.table}:${row.id}`, row.reason]));
  const written: SupplyMark[] = [];
  const skipped = new Map<string, { held: boolean; rows: Set<string> }>();
  for (const mark of marks) {
    const reason = blocked.has(mark.orderId) ? 'edit_held' : reasons.get(cloudIdentity(mark));
    if (reason === undefined) {
      written.push(mark);
      continue;
    }
    const entry = skipped.get(mark.orderId) ?? { held: false, rows: new Set<string>() };
    entry.held = entry.held || reason === 'edit_held';
    entry.rows.add(mark.row);
    skipped.set(mark.orderId, entry);
  }
  return { written, skipped: [...skipped].map(([orderId, entry]) => ({ orderId, held: entry.held, rows: [...entry.rows] })) };
}

/** "#24 Ayşe Yılmaz işi başka yerde düzenleniyor, 2 ürün değişmedi" */
export function supplySkippedMessage(orderNumber: number, customerName: string, skip: Pick<SupplySkip, 'held' | 'rows'>): string {
  const name = `${formatOrderNumber(orderNumber)} ${customerName}`.trim();
  return skip.held
    ? `${name} işi başka yerde düzenleniyor, ${skip.rows.length} ürün değişmedi`
    : `${name} işinde ${skip.rows.length} ürün kaydedilemedi`;
}

export function supplyDoneMessage(count: number, status: SupplyStatus): string {
  return `${count} ürün "${supplyStatusLabel(status)}" olarak işaretlendi`;
}

export function supplyUndoneMessage(count: number): string {
  return `${count} ürün eski durumuna döndü`;
}

export function supplyChangedElsewhereMessage(count: number): string {
  return `${count} ürün başka yerde değiştiği için geri alınmadı`;
}
