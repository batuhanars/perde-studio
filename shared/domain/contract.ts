import type { ShopSettings } from './catalog';
import type { ContractClause } from './contractClause';
import { liveClauses } from './contractClause';
import { pdfFileName } from '../lib/fileName';
import { buildOrderDocument, type OrderDocumentInput, type QuoteDocument } from './document';
import { formatOrderDate, formatOrderDateTime, formatOrderNumber, type Order } from './order';
import { balanceView, formatDeliveryDate, MONEY_LABELS, orderMoney } from './orderSummary';
import { formatMoney } from './pricing';
import { includedLayers } from './product';
import { PRODUCT_TYPES } from './productTypes';
import type { Signature } from './signature';
import { normalizeNationalId } from './nationalId';
import { isSignatureValid } from './signature';

/**
 * Satış sözleşmesi (Sözleşme + İmza contract S-e, S-f). Belgenin görünüm modeli
 * saf veridir (düz metin ve diziler), JSON'a çevrilip saklanabilir. HTML/ekran
 * hesap yapmaz. Hukuki dil yok (S-a): ekrandaki ad yalnız "İmza".
 */

const NONE = '—';

/** Sözleşme para kutularının etiketleri, tek yerde (Teslim Revize AT). Kalan: `MONEY_LABELS.remaining`. */
const CONTRACT_MONEY_LABELS = { total: 'Tutar', deposit: 'Kapora', payments: 'Alınan Ödeme' } as const;

/** İmza kutularının üstündeki sabit cümle (dc.html "SÖZLEŞME İÇERİĞİ"). */
export const CONTRACT_CONFIRMATION = 'Ölçüler yerinde alınmış ve taraflarca teyit edilmiştir.';

export interface ContractParty {
  name: string;
  address: string | null;
  phone: string | null;
  /** Yalnız satıcıda (Teslim Revize P1); eski anlık görüntüde yoktur. */
  taxOffice?: string | null;
  taxNumber?: string | null;
}

/** Ödeme şartları bölümünün başlığı (P2): ekranda ve PDF'te aynı. */
export const PAYMENT_TERMS_TITLE = 'ÖDEME ŞARTLARI';

/** Alıcı bloğundaki satır (P2): yalnız doluysa; sözleşme ekranı ve sözleşme PDF'i. */
export function nationalIdLine(nationalId: string | null | undefined): string | null {
  return nationalId == null || nationalId === '' ? null : `T.C. Kimlik No: ${nationalId}`;
}

/** Satıcı bloğundaki vergi satırı: `Vergi Dairesi: X · Vergi No: Y`; tek dolu olan da yazılır, ikisi de boşsa `null`. */
export function partyTaxLine(party: Pick<ContractParty, 'taxOffice' | 'taxNumber'>): string | null {
  const parts: string[] = [];
  if (party.taxOffice != null && party.taxOffice !== '') parts.push(`Vergi Dairesi: ${party.taxOffice}`);
  if (party.taxNumber != null && party.taxNumber !== '') parts.push(`Vergi No: ${party.taxNumber}`);
  return parts.length === 0 ? null : parts.join(' · ');
}

export interface ContractMoneyBox {
  label: string;
  value: string;
  tone: 'plain' | 'hero';
}

export interface ContractDocument {
  title: string;
  /** Kilit tarihi `GG.AA.YYYY` ya da "—". */
  date: string;
  seller: ContractParty;
  buyer: ContractParty;
  /** "Sipariş Özeti" satırları (etiket, değer). */
  summary: { label: string; value: string }[];
  /** Tutar · Kapora · [Alınan Ödeme ·] Kalan (ödeme yoksa Alınan Ödeme kutusu yok). */
  money: ContractMoneyBox[];
  /** Madde metinleri, sıralı. Numara sıradan türer (1., 2., ...). */
  clauses: string[];
  confirmation: string;
  /** Ödeme şartları (P2): siparişin serbest metni, anlık görüntüye girer. Boş = `null`; eski görüntüde yoktur. */
  paymentTerms?: string | null;
}

export interface ContractDocumentInput {
  order: Order;
  customer: { name: string; address: string | null; phone: string | null } | null;
  shop: ShopSettings;
  clauses: readonly ContractClause[];
}

/**
 * Siparişte geçen perde türleri: tekrarsız, `PRODUCT_TYPES` sırasıyla
 * (belirlenimci, `orderSummary` ile aynı kural). Hiç ürün yoksa boş dizi.
 */
export function contractProductTypeLabels(order: Pick<Order, 'rooms'>): string[] {
  const present = new Set(
    order.rooms.flatMap((room) => room.windows.flatMap((win) => includedLayers(win.productLayers).map((layer) => layer.type))),
  );
  return PRODUCT_TYPES.filter((definition) => present.has(definition.type)).map((definition) => definition.label);
}

export function buildContractDocument(input: ContractDocumentInput): ContractDocument {
  const { order, shop, customer } = input;
  const windowCount = order.rooms.reduce((sum, room) => sum + room.windows.length, 0);
  const types = contractProductTypeLabels(order);
  const money = orderMoney(order);
  const balance = balanceView(money);

  const summary = [
    { label: 'Sipariş kapsamı', value: `${order.rooms.length} oda · ${windowCount} pencere` },
    { label: 'Perde türleri', value: types.length === 0 ? NONE : types.join(', ') },
  ];
  if (order.items.length > 0) summary.push({ label: 'Aksesuar', value: `${order.items.length} kalem` });
  summary.push({ label: 'Teslim tarihi', value: formatDeliveryDate(order.deliveryDate) });

  return {
    title: 'SATIŞ SÖZLEŞMESİ',
    date: order.lockedAt === null ? NONE : formatOrderDate(order.lockedAt),
    seller: {
      name: shop.shopName ?? '',
      address: shop.shopAddress,
      phone: shop.shopPhone,
      taxOffice: shop.shopTaxOffice,
      taxNumber: shop.shopTaxNumber,
    },
    buyer: customer ?? { name: NONE, address: null, phone: null },
    summary,
    money: [
      { label: CONTRACT_MONEY_LABELS.total, value: formatMoney(money.grandTotal), tone: 'plain' },
      {
        label:
          order.deposit === null || order.depositOn === null
            ? CONTRACT_MONEY_LABELS.deposit
            : `${CONTRACT_MONEY_LABELS.deposit} · ${formatDeliveryDate(order.depositOn)}`,
        value: order.deposit === null ? NONE : formatMoney(order.deposit),
        tone: 'plain',
      },
      // Teslim Revize AT: ödeme varsa tek satır (toplam); Kalan her durumda Sipariş Özeti'nin Kalan'ı. İmzadan sonra
      // eklenen ödeme imzalı belgeye yansımaz çünkü imzalı belge saklı anlık görüntüden çizilir.
      ...(order.payments.length === 0
        ? []
        : [{ label: CONTRACT_MONEY_LABELS.payments, value: formatMoney(money.paymentsTotal), tone: 'plain' as const }]),
      {
        label: balance.kind === 'overpaid' ? balance.label : MONEY_LABELS.remaining,
        value: balance.kind === 'unpriced' ? NONE : balance.value,
        tone: 'hero',
      },
    ],
    clauses: liveClauses(input.clauses).map((clause) => clause.text),
    confirmation: CONTRACT_CONFIRMATION,
    paymentTerms: order.paymentTerms,
  };
}

/**
 * İlk imza anında alınan anlık görüntü (S-f): ekranın göstereceği belge + C3'te
 * PDF ekine girecek teklif modeli. İmzadan sonra ekran ve PDF bundan çizilir.
 */
export interface ContractSnapshot {
  document: ContractDocument;
  quote: QuoteDocument;
}

export type ContractSnapshotInput = ContractDocumentInput & Pick<OrderDocumentInput, 'fabrics' | 'pleatTypes' | 'variants'>;

export function buildContractSnapshot(input: ContractSnapshotInput): ContractSnapshot {
  return {
    document: buildContractDocument(input),
    // Ek teklif ödemeleriyle çizilir (Teslim Revize AT): sözleşme ve ekindeki teklif aynı Kalan'ı gösterir.
    quote: buildOrderDocument(input, 'quote'),
  };
}

/** Saklanan JSON'u okur; temel şekil bozuksa `null`. */
export function parseContractSnapshot(json: string): ContractSnapshot | null {
  try {
    const raw = JSON.parse(json) as Partial<ContractSnapshot> | null;
    if (raw === null || typeof raw !== 'object' || typeof raw.document !== 'object' || typeof raw.quote !== 'object') {
      return null;
    }
    if (raw.document === null || raw.quote === null) return null;
    return raw as ContractSnapshot;
  } catch {
    return null;
  }
}

export type ContractRole = 'customer' | 'seller';

/**
 * Siparişin sözleşme kaydı: anlık görüntü + iki imza. İmza ve zamanı çift olarak
 * ya ikisi dolu ya ikisi `null` (`signOrderContract` garanti eder).
 */
export interface OrderContract {
  snapshot: ContractSnapshot;
  customerSignature: Signature | null;
  customerSignedAt: string | null;
  sellerSignature: Signature | null;
  sellerSignedAt: string | null;
  /** Müşteri T.C. Kimlik No (P2): yalnız sözleşme kaydında, anlık görüntüde değil; boş = `null`. */
  customerNationalId: string | null;
  /** İmzalar kalarak düzenlemeye açıldığı an (P3); `null` = hiç açılmadı. */
  reopenedAt: string | null;
}

/**
 * İmza ekler ya da yeniler. Kayıt yoksa `snapshot` ile oluşur (ilk imza); varsa
 * görüntü DEĞİŞMEZ (S-f: imza yenilemek görüntüyü yenilemez). Geçersiz imza
 * (çok kısa çizgi) reddedilir, `null` döner.
 */
export function signOrderContract(
  current: OrderContract | null,
  role: ContractRole,
  signature: Signature,
  at: string,
  snapshot: ContractSnapshot,
  nationalId?: string | null,
): OrderContract | null {
  if (!isSignatureValid(signature)) return null;
  // T.C. No (P2): yalnız müşteri imzasında yazılır (verilmediyse mevcut değer kalır), satıcı imzası değiştirmez.
  // Geçersiz uzunluk (1-10 hane) reddedilir.
  let customerNationalId = current?.customerNationalId ?? null;
  if (role === 'customer' && nationalId !== undefined) {
    const normalized = nationalId === null ? null : normalizeNationalId(nationalId);
    if (normalized === undefined) return null;
    customerNationalId = normalized;
  }
  const base: OrderContract = current ?? {
    snapshot,
    customerSignature: null,
    customerSignedAt: null,
    sellerSignature: null,
    sellerSignedAt: null,
    customerNationalId: null,
    reopenedAt: null,
  };
  return role === 'customer'
    ? { ...base, customerSignature: signature, customerSignedAt: at, customerNationalId }
    : { ...base, sellerSignature: signature, sellerSignedAt: at };
}

/** Sağ paneldeki durum kutusu (S-e). `signedAt`: son imzanın zamanı (yalnız tamamlandıysa). */
export type ContractStatusKind = 'waiting' | 'customer-signed' | 'seller-signed' | 'complete';

export interface ContractStatus {
  kind: ContractStatusKind;
  text: string;
}

export function contractStatus(contract: OrderContract | null): ContractStatus {
  const customer = contract?.customerSignature != null;
  const seller = contract?.sellerSignature != null;
  if (customer && seller) {
    const last = [contract.customerSignedAt, contract.sellerSignedAt].filter((value): value is string => value !== null).sort().pop();
    return { kind: 'complete', text: `İmzalandı · ${last === undefined ? NONE : formatOrderDateTime(last)}` };
  }
  if (customer) return { kind: 'customer-signed', text: 'Müşteri imzaladı, satıcı imzası bekleniyor' };
  if (seller) return { kind: 'seller-signed', text: 'Satıcı imzaladı, müşteri imzası bekleniyor' };
  return { kind: 'waiting', text: 'İmza bekleniyor' };
}

/** İmza kutusunun altındaki etiket: "Satıcı · <firma>" / "Alıcı · <müşteri>", imzalıysa " · imzalandı GG.AA.YYYY SS:DD". */
export function signatureLabel(role: ContractRole, name: string, signedAt: string | null): string {
  const base = `${role === 'seller' ? 'Satıcı' : 'Alıcı'} · ${name}`;
  return signedAt === null ? base : `${base} · imzalandı ${formatOrderDateTime(signedAt)}`;
}

/**
 * İmza modalının alt başlığı (S-h): "<ad> · Sipariş #N · <Genel Toplam> · Ölçüler
 * teyit edilmiştir." Genel Toplam yoksa (hiç fiyat girilmemiş, 0 TL) o parça yazılmaz.
 */
export function signaturePadSubtitle(input: { name: string; orderNumber: number; total: string }): string {
  const parts = [input.name, `Sipariş ${formatOrderNumber(input.orderNumber)}`];
  if (input.total !== formatMoney(0)) parts.push(input.total);
  parts.push('Ölçüler teyit edilmiştir.');
  return parts.join(' · ');
}

/** Paylaşılan sözleşme dosyasının adı (S-j, Teslim Revize A-f): ASCII küçük harf, numarasız, `sozlesme-ahmet-yilmaz.pdf`. */
export function contractFileName(customerName: string | null = null, sequence = 1): string {
  return pdfFileName('sozlesme', customerName, sequence);
}

/** İki imza da atılmış mı (S-e: yalnız o zaman Paylaş / Yazdır, S-j: yalnız o zaman PDF). */
export function isContractComplete(contract: OrderContract | null | undefined): contract is OrderContract {
  return contract != null && contract.customerSignature !== null && contract.sellerSignature !== null;
}

/**
 * Görünen uyarı (P3): imzalar kalarak düzenlemeye açıldıysa Sipariş Özeti şeridinin ve sözleşme ekranının
 * metni. Değişiklik olup olmadığı hesaplanmaz; metin yalnız olanı söyler. Açılmadıysa `null`.
 */
export function contractReopenNotice(contract: OrderContract | null | undefined): string | null {
  if (contract == null || contract.reopenedAt === null) return null;
  return `İş imzadan sonra düzenlemeye açıldı · ${formatOrderDateTime(contract.reopenedAt)}. Sözleşme imzalandığı haliyle duruyor.`;
}

/** Sipariş kaydında en az bir imza var mı (S-g: kilit açma uyarısı). */
export function hasAnySignature(contract: OrderContract | null | undefined): boolean {
  return contract != null && (contract.customerSignature !== null || contract.sellerSignature !== null);
}
