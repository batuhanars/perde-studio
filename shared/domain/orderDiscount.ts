import { priceToText } from './catalog';
import { parseMoney, parseNum } from './measurement';
import type { Order } from './order';
import { canEditMoney, isValidAmount } from './orderMoney';
import { formatDiscount, orderMoney } from './orderSummary';
import { formatMoney } from './pricing';

/**
 * İskonto girişi: tutar (TL), yüzde ya da bölen. Siparişte üçünden en fazla biri dolu olur. Tablet, telefon ve panel
 * aynı etiketleri, sınırları ve dönüşümü buradan okur.
 */
export type DiscountKind = 'amount' | 'percent' | 'divisor';

type DiscountFields = Pick<Order, 'discount' | 'discountPercent' | 'discountDivisor'>;

export interface DiscountKindInfo {
  kind: DiscountKind;
  label: string;
  fieldLabel: string;
  /** Tuş takımında sayının yanında duran birim. */
  suffix: string;
  hint: string;
  errorText: string;
}

const MAX_PERCENT = 100;

export const DISCOUNT_KINDS: readonly DiscountKindInfo[] = [
  {
    kind: 'amount',
    label: 'Tutar',
    fieldLabel: 'İskonto (TL)',
    suffix: 'TL',
    hint: 'Düşülecek tutarı yazın (örn. 2.000).',
    errorText: 'Geçerli bir tutar girin (örn. 1.250,50).',
  },
  {
    kind: 'percent',
    label: 'Yüzde',
    fieldLabel: 'İskonto (%)',
    suffix: '%',
    hint: 'Yüzdeyi yazın (örn. 10).',
    errorText: '0 ile 100 arasında bir sayı girin.',
  },
  {
    kind: 'divisor',
    label: 'Bölen',
    fieldLabel: 'İskonto (bölen)',
    suffix: '',
    hint: 'Toplam bu sayıya bölünür (örn. 1,2).',
    errorText: "1'den büyük bir sayı girin.",
  },
];

export const DISCOUNT_CLEAR_HINT = 'Boş bırakıp kaydederseniz iskonto kalkar.';

export function discountKindInfo(kind: DiscountKind): DiscountKindInfo {
  return DISCOUNT_KINDS.find((info) => info.kind === kind) ?? DISCOUNT_KINDS[0];
}

/** Siparişte yazılı iskonto; yoksa `null`. Öncelik hesapla aynı: bölen, yüzde, tutar. */
export function storedDiscount(order: DiscountFields): { kind: DiscountKind; value: number } | null {
  if (order.discountDivisor !== null) return { kind: 'divisor', value: order.discountDivisor };
  if (order.discountPercent !== null) return { kind: 'percent', value: order.discountPercent };
  if (order.discount !== null) return { kind: 'amount', value: order.discount };
  return null;
}

/** Pencere hangi seçenekle açılır: siparişin kendi iskontosu, yoksa dükkânın en son işinde kullandığı, o da yoksa tutar. */
export function initialDiscountKind(order: DiscountFields, orders: readonly (DiscountFields & Pick<Order, 'number'>)[]): DiscountKind {
  const own = storedDiscount(order);
  if (own !== null) return own.kind;
  const latest = orders.reduce<(typeof orders)[number] | null>(
    (best, candidate) => (storedDiscount(candidate) !== null && (best === null || candidate.number > best.number) ? candidate : best),
    null
  );
  return (latest === null ? null : storedDiscount(latest))?.kind ?? 'amount';
}

export function isValidDiscount(kind: DiscountKind, value: number | null): boolean {
  if (value === null) return true;
  if (!isValidAmount(value)) return false;
  if (kind === 'divisor') return value > 1;
  return value >= 0 && (kind === 'amount' || value <= MAX_PERCENT);
}

/** Yazı alanından okur: boş `null` değer, okunamayan ya da sınır dışı sayı `valid: false`. */
export function readDiscountText(kind: DiscountKind, text: string): { value: number | null; valid: boolean } {
  if (text.trim() === '') return { value: null, valid: true };
  const value = kind === 'amount' ? parseMoney(text) : parseNum(text);
  return { value, valid: value !== null && isValidDiscount(kind, value) };
}

/** Yazı alanının açılış metni: yalnız seçili seçenek siparişte yazılı olansa dolu. */
export function discountText(order: DiscountFields, kind: DiscountKind): string {
  const stored = storedDiscount(order);
  if (stored === null || stored.kind !== kind) return '';
  return kind === 'amount' ? priceToText(stored.value) : String(stored.value).replace('.', ',');
}

/** İskontoyu yazar, öbür iki alanı boşaltır; `null` üçünü de boşaltır. Kilitli siparişte ve geçersiz değerde aynı sipariş döner. */
export function withDiscount(order: Order, kind: DiscountKind, value: number | null): Order {
  if (!isValidDiscount(kind, value) || !canEditMoney(order, 'discount')) return order;
  const next: DiscountFields = {
    discount: kind === 'amount' && value !== null ? Math.round(value * 100) / 100 : null,
    discountPercent: kind === 'percent' ? value : null,
    discountDivisor: kind === 'divisor' ? value : null,
  };
  const same =
    order.discount === next.discount && order.discountPercent === next.discountPercent && order.discountDivisor === next.discountDivisor;
  return same ? order : { ...order, ...next };
}

/** Yazılan iskontonun canlı karşılığı: `= −2.000,00 ₺ · Genel Toplam 33.000,00 ₺`. Değer yoksa ya da geçersizse `null`. */
export function discountPreview(order: Order, kind: DiscountKind, value: number | null): string | null {
  if (value === null || !isValidDiscount(kind, value)) return null;
  const money = orderMoney(withDiscount(order, kind, value));
  return `= ${formatDiscount(money.discount)} · ${order.discountIncludesItems ? 'Genel Toplam' : 'Anlaşılan'} ${formatMoney(money.agreed)}`;
}
