import { deviceText } from '../../lib/deviceLayout';
import { editHeldRejectionText, holderNameFromDetail } from '@shared/domain/editHold';
import type { RejectReason } from '../../remote/sync/engine';
import type { SyncStatus } from '../../store/syncStore';

/**
 * Senkron ekranlarının saf metin ve karar mantığı (Senkron K4c, contract §2, §3, §4.1, §5). React, depo ve ağ
 * bilmez: rail satırı, şerit seçimi, ret metinleri ve onay metni burada, testle.
 */

/** Bekleyen değişikliğin şeride çıktığı eşik (gün, §3). Tek yerde. */
export const SYNC_REMINDER_DAYS = 3;

const MS_PER_DAY = 86_400_000;
/** Türkiye 2016'dan beri sabit UTC+3 (yaz saati yok); Hermes'te `Intl` saat dilimine güvenilmez. */
const ISTANBUL_OFFSET_MS = 3 * 3_600_000;

const pad = (value: number) => String(value).padStart(2, '0');

function istanbulParts(date: Date): { dayNumber: number; day: string; month: string; time: string } {
  const shifted = new Date(date.getTime() + ISTANBUL_OFFSET_MS);
  return {
    dayNumber: Math.floor(shifted.getTime() / MS_PER_DAY),
    day: pad(shifted.getUTCDate()),
    month: pad(shifted.getUTCMonth() + 1),
    time: `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`,
  };
}

/** `SS:DD` (İstanbul saati); bugün değilse `GG.AA SS:DD`. */
export function formatSyncTime(isoDate: string, now: Date): string {
  const at = istanbulParts(new Date(isoDate));
  if (at.dayNumber === istanbulParts(now).dayNumber) return at.time;
  return `${at.day}.${at.month} ${at.time}`;
}

// ---------------------------------------------------------------------------
// Rail satırı (§2)

export type SyncLineTone = 'error' | 'warn' | 'neutral';

export interface SyncLineState {
  rejectionCount: number;
  awaitingInitialUpload: boolean;
  status: SyncStatus;
  pendingOrderCount: number;
  pendingCustomerCount: number;
  pendingSettings: boolean;
  lastSuccessAt: string | null;
}

export interface SyncLine {
  /** `null`: alt satır yok (hiç tur tamamlanmadı, §2'de metni olmayan durum). */
  text: string | null;
  tone: SyncLineTone;
}

export function hasPendingChanges(
  state: Pick<SyncLineState, 'pendingOrderCount' | 'pendingCustomerCount' | 'pendingSettings'>,
): boolean {
  return state.pendingOrderCount > 0 || state.pendingCustomerCount > 0 || state.pendingSettings;
}

export const SYNC_UPDATE_REQUIRED_PANEL_TEXT = deviceText(
  'Uygulamanın yeni sürümü gerekiyor. Değişiklikleriniz bu tablette duruyor, güncelleyince gönderilecek.',
  'Uygulamanın yeni sürümü gerekiyor. Değişiklikleriniz bu telefonda duruyor, güncelleyince gönderilecek.'
);

/**
 * Rail alt satırı (K5-4, contract §4.2): TEK satır, kısa metin; uzun biçimler `syncPanelLine`de.
 * Öncelik yukarıdan aşağıya, ilk tutan yazılır.
 */
export function syncRailLine(state: SyncLineState, now: Date): SyncLine {
  const pending = hasPendingChanges(state);
  if (state.status === 'update_required') return { text: 'Güncelleme gerekli', tone: 'error' };
  if (state.rejectionCount > 0) return { text: `${state.rejectionCount} gönderilemedi`, tone: 'error' };
  if (state.awaitingInitialUpload) return { text: 'Henüz gönderilmedi', tone: 'warn' };
  if (state.status === 'syncing') return { text: 'Gönderiliyor…', tone: 'neutral' };
  if (state.status === 'offline' && pending) {
    return { text: state.pendingOrderCount > 0 ? `İnternet yok · ${state.pendingOrderCount} bekliyor` : 'İnternet yok', tone: 'warn' };
  }
  if (pending) return { text: state.pendingOrderCount > 0 ? `${state.pendingOrderCount} iş bekliyor` : 'Değişiklik bekliyor', tone: 'neutral' };
  // Bekleyen yokken hata = gönderim bitti, çekme başarısız.
  if (state.status === 'error') return { text: 'Alınamadı', tone: 'warn' };
  if (state.lastSuccessAt !== null) return { text: `Gönderildi · ${formatSyncTime(state.lastSuccessAt, now)}`, tone: 'neutral' };
  return { text: null, tone: 'neutral' };
}

/** Senkron paneli durum satırı (K4c §2 uzun metinleri + K5 güncelleme gerekli). Öncelik `syncRailLine` ile aynı. */
export function syncPanelLine(state: SyncLineState, now: Date): SyncLine {
  const pending = hasPendingChanges(state);
  if (state.status === 'update_required') return { text: SYNC_UPDATE_REQUIRED_PANEL_TEXT, tone: 'error' };
  if (state.rejectionCount > 0) return { text: `${state.rejectionCount} değişiklik gönderilemedi`, tone: 'error' };
  if (state.awaitingInitialUpload) return { text: 'Veriler henüz gönderilmedi', tone: 'warn' };
  if (state.status === 'syncing') return { text: 'Gönderiliyor…', tone: 'neutral' };
  if (state.status === 'offline' && pending) {
    const what = state.pendingOrderCount > 0 ? `${state.pendingOrderCount} iş bekliyor` : 'değişiklik bekliyor';
    return { text: `İnternet yok · ${what}`, tone: 'warn' };
  }
  if (pending) {
    return {
      text: state.pendingOrderCount > 0 ? `${state.pendingOrderCount} işte değişiklik bekliyor` : 'Değişiklik bekliyor',
      tone: 'neutral',
    };
  }
  if (state.status === 'error') return { text: 'Yeni kayıtlar alınamadı, tekrar denenecek', tone: 'warn' };
  if (state.lastSuccessAt !== null) return { text: `Gönderildi · ${formatSyncTime(state.lastSuccessAt, now)}`, tone: 'neutral' };
  return { text: null, tone: 'neutral' };
}

// ---------------------------------------------------------------------------
// Şerit (§3, §5)

export interface SyncBarInput {
  awaitingInitialUpload: boolean;
  rejectionCount: number;
  oldestPendingAt: string | null;
  isOwner: boolean;
}

export type SyncBar =
  | { kind: 'initial' }
  /** İlk yükleme reddedildi (§5): "Ayrıntı" paneli açar. */
  | { kind: 'rejected' }
  | { kind: 'stale'; days: number }
  /** Çalışan rolü, ilk yükleme bekliyor (§5): düğme yok, metin. */
  | { kind: 'staff_wait' };

/** `oldestPendingAt` kaç tam gündür bekliyor; 3 günden azsa `null` (2 gün 23 saat = şerit yok). */
export function staleDays(oldestPendingAt: string | null, now: Date): number | null {
  if (oldestPendingAt === null) return null;
  const elapsed = now.getTime() - new Date(oldestPendingAt).getTime();
  const days = Math.floor(elapsed / MS_PER_DAY);
  return days >= SYNC_REMINDER_DAYS ? days : null;
}

/** Şerit önceliği: ilk yükleme > 3 günden eski bekleyen > yok. Aynı anda yalnız biri. */
export function syncBar(input: SyncBarInput, now: Date): SyncBar | null {
  if (input.awaitingInitialUpload) {
    if (!input.isOwner) return { kind: 'staff_wait' };
    return input.rejectionCount > 0 ? { kind: 'rejected' } : { kind: 'initial' };
  }
  const days = staleDays(input.oldestPendingAt, now);
  return days === null ? null : { kind: 'stale', days };
}

export const SYNC_BAR_TEXT = {
  initial: deviceText('Bu tabletteki kayıtlar henüz buluta gönderilmedi.', 'Bu telefondaki kayıtlar henüz buluta gönderilmedi.'),
  rejected: 'Bazı kayıtlar gönderilemedi.',
  staffWait: 'Yöneticiniz verileri buluta gönderene kadar bekleyin.',
} as const;

export function staleBarText(days: number): string {
  return `${days} gündür gönderilmemiş değişiklik var. Bu bilgiler yalnız bu ${deviceText('tablette', 'telefonda')}.`;
}

// ---------------------------------------------------------------------------
// İlk yükleme onayı (§5)

export const INITIAL_UPLOAD_OFFLINE_TEXT = 'İnternet bağlantısı yok. Bağlanınca tekrar deneyin.';

export function initialUploadConfirmText(customerCount: number, orderCount: number): string {
  return `Bu ${deviceText('tabletteki', 'telefondaki')} ${customerCount} müşteri ve ${orderCount} iş firmanızın bulut hesabına gönderilecek. Silinmiş kayıtlar gönderilmez. İnternet bağlantısı gerekir.`;
}

// ---------------------------------------------------------------------------
// Ret metinleri (§4.1)

/** Reddedilen satırın yerel veriden okunan kimliği; bulunamayan alan `null` ("Bir kayıt"). */
export interface RejectionLookup {
  orderNumber: number | null;
  customerName: string | null;
  /** Katalog kaydının (kumaş, pile, perde türü, madde) ya da müşterinin adı. */
  recordName: string | null;
}

export interface RejectionView {
  text: string;
  /** Yalnız `invalid`: teknik metin, destek için küçük gri satır. */
  detail: string | null;
}

/** Sayının okunuşuna göre bulunma eki: "#2'deki", "#6'daki", "#20'deki", "#30'daki". */
export function locativeSuffix(n: number): 'deki' | 'daki' {
  const BACK_ONES = new Set([6, 9]); // altı, dokuz
  const BACK_TENS = new Set([1, 3, 4, 6, 9]); // on, otuz, kırk, altmış, doksan
  const ones = n % 10;
  if (ones !== 0) return BACK_ONES.has(ones) ? 'daki' : 'deki';
  const tens = Math.floor(n / 10) % 10;
  if (tens === 0) return 'deki'; // yüz, bin
  return BACK_TENS.has(tens) ? 'daki' : 'deki';
}

export function rejectionText(rejection: { reason: RejectReason; detail: string }, lookup: RejectionLookup): RejectionView {
  const order = lookup.orderNumber === null ? 'Bir kayıt' : `İş #${lookup.orderNumber}`;
  switch (rejection.reason) {
    case 'not_assignee':
      return { text: `${order} başka birine devredildiği için gönderilemedi.`, detail: null };
    case 'not_visible':
      return { text: `${lookup.customerName ?? 'Bir kayıt'} artık listenizde olmadığı için gönderilemedi.`, detail: null };
    case 'permission':
      return { text: 'Bu değişikliği yalnız yönetici yapabilir.', detail: null };
    case 'edit_held':
      // Web D1 §2d: sipariş başka istemcide düzenleniyor; yerel değişiklik gönderilmedi.
      return { text: editHeldRejectionText(holderNameFromDetail(rejection.detail)), detail: null };
    case 'invalid': {
      const detail = rejection.detail === '' ? null : rejection.detail;
      if (lookup.recordName !== null) return { text: `${lookup.recordName} kabul edilmedi.`, detail };
      if (lookup.orderNumber !== null) {
        return { text: `İş #${lookup.orderNumber}'${locativeSuffix(lookup.orderNumber)} bir kayıt sunucuda kabul edilmedi.`, detail };
      }
      return { text: 'Bir kayıt sunucuda kabul edilmedi.', detail };
    }
  }
}

/**
 * Buluta gitmemiş veri var mı (Dışa Aktar DA2): senkron panelinde Yedek Al yalnız bu hâlde çizilir.
 */
export function hasUnsentData(input: {
  pendingOrderCount: number;
  pendingCustomerCount: number;
  pendingSettings: boolean;
  rejectionCount: number;
  awaitingInitialUpload: boolean;
}): boolean {
  return (
    input.pendingOrderCount > 0 ||
    input.pendingCustomerCount > 0 ||
    input.pendingSettings ||
    input.rejectionCount > 0 ||
    input.awaitingInitialUpload
  );
}
