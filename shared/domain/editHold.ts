/**
 * Düzenleme tutuşu (Web D1, contract `WEB_D1_DUZENLEME_TUTUSU_CONTRACT.md`): bir siparişi aynı anda yalnız bir istemci
 * düzenler. Bulut RPC'lerinin (`order_edit_claim`, `order_edit_status`) cevabını okur ve ekran metinlerini üretir.
 * Saf, platformsuz: tablet ve panel aynı dosyayı kullanır. Arayüzde "kilit" kelimesi geçmez (o, "Siparişi Kilitle").
 */

export type EditClientKind = 'tablet' | 'web';

export interface EditHoldHolder {
  memberId: string;
  fullName: string;
  /** Rejection'dan öğrenilen tutuşta bilinmeyebilir (`null`). */
  clientKind: EditClientKind | null;
  clientId: string | null;
  claimedAt: string | null;
  expiresAt: string | null;
}

export interface EditClaimResult {
  heldByMe: boolean;
  holder: EditHoldHolder | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const str = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

/** RPC'nin `holder` nesnesi → `EditHoldHolder`; boş ya da bozuk giriş `null`. */
export function parseEditHold(raw: unknown): EditHoldHolder | null {
  if (!isRecord(raw)) return null;
  const fullName = str(raw.full_name);
  if (fullName === null) return null;
  const kind = raw.client_kind;
  return {
    memberId: str(raw.member_id) ?? '',
    fullName,
    clientKind: kind === 'tablet' || kind === 'web' ? kind : null,
    clientId: str(raw.client_id),
    claimedAt: str(raw.claimed_at),
    expiresAt: str(raw.expires_at),
  };
}

/** `order_edit_claim` cevabı. Bozuk cevap "tutuş yok" sayılır (sahayı engelleme kuralı). */
export function parseClaimResult(raw: unknown): EditClaimResult {
  if (!isRecord(raw)) return { heldByMe: false, holder: null };
  return { heldByMe: raw.held_by_me === true, holder: parseEditHold(raw.holder) };
}

/** Sipariş salt okunur mu: tutuş başkasında. Tutuş yoksa (tamamlanmış sipariş dahil) engel yok. */
export function isBlockedByOther(result: EditClaimResult): boolean {
  return !result.heldByMe && result.holder !== null;
}

const KIND_LABEL: Record<EditClientKind, string> = { tablet: 'Tablet', web: 'Panel' };

/** "Ad · Tablet" / "Ad · Panel" (istemci türü bilinmiyorsa yalnız ad): "şu an {kim · cihaz} düzenliyor" cümleleri için. */
export function holderLabel(holder: Pick<EditHoldHolder, 'fullName' | 'clientKind'>): string {
  return holder.clientKind === null ? holder.fullName : `${holder.fullName} · ${KIND_LABEL[holder.clientKind]}`;
}

/**
 * "Sahada: Ad · Tablet" (tablet tutuşu) ya da "Düzenleniyor: Ad · Panel" (web tutuşu). `isMe` ise ad yerine "siz".
 * İstemci türü bilinmiyorsa (rejection'dan) yalnız "Düzenleniyor: Ad".
 */
export function holdLine(holder: Pick<EditHoldHolder, 'fullName' | 'clientKind'>, isMe = false): string {
  const name = isMe ? 'siz' : holder.fullName;
  if (holder.clientKind === null) return `Düzenleniyor: ${name}`;
  const prefix = holder.clientKind === 'tablet' ? 'Sahada' : 'Düzenleniyor';
  return `${prefix}: ${name} · ${KIND_LABEL[holder.clientKind]}`;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** "az önce", "5 dakikadır", "2 saattir", "3 gündür". Geçersiz ya da gelecekteki tarih "az önce". */
export function elapsedText(fromIso: string, nowIso: string): string {
  const from = Date.parse(fromIso);
  const now = Date.parse(nowIso);
  if (Number.isNaN(from) || Number.isNaN(now)) return 'az önce';
  const diff = now - from;
  if (diff < MINUTE_MS) return 'az önce';
  if (diff < HOUR_MS) return `${Math.floor(diff / MINUTE_MS)} dakikadır`;
  if (diff < DAY_MS) return `${Math.floor(diff / HOUR_MS)} saattir`;
  return `${Math.floor(diff / DAY_MS)} gündür`;
}

/** Sunucunun `edit_held` reddi `detail`'i: "<ad> düzenliyor". Adı çıkarır; biçim bozuksa `null`. */
export function holderNameFromDetail(detail: string): string | null {
  const suffix = ' düzenliyor';
  if (!detail.endsWith(suffix)) return null;
  const name = detail.slice(0, -suffix.length).trim();
  return name === '' ? null : name;
}

/** Tablet: gönderimi `edit_held` ile reddedilen değişikliğin kullanıcı metni. */
export function editHeldRejectionText(holderName: string | null): string {
  return holderName === null
    ? 'Bu siparişi başkası düzenliyor; değişiklikleriniz gönderilmedi.'
    : `Bu siparişi ${holderName} düzenliyor; değişiklikleriniz gönderilmedi.`;
}
