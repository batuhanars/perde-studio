/**
 * Canlı izleme (Web canlı B1, contract `WEB_CANLI_B1_CONTRACT.md` §3): sunucunun `company:<id>` kanalına attığı
 * "değişti" sinyalinin saf işleyicisi. Paket import etmez; Vue ve supabase-js yapıştırıcısı panelde (`useLiveSignals`).
 * Veri kanaldan akmaz: sinyal yalnız "yeniden çek" der.
 */

/** `notice`: yalnız bildirim listesi değişti (Web Bildirim N1); firma verisi ve tutuşlar aynı kalır. */
export type LiveSignalKind = 'data' | 'hold' | 'notice';

export interface LiveSignal {
  kind: LiveSignalKind;
  /** Etkilenen siparişler; `all` ise boş. */
  orderIds: string[];
  /** Sunucu 50'den çok sipariş saydı: hepsini yenile. */
  all: boolean;
  /** Yazımı yapan istemci; kendi yazımımızı ayıklamak için. */
  clientId: string | null;
}

/** Aynı pencerede gelen sinyallerin birleşik sonucu. */
export interface LiveBatch {
  /** Firma verisini (`sync_pull`) yeniden çek. */
  refetchData: boolean;
  /** Tutuş durumu yeniden okunacak siparişler (`all` iken boş). */
  holdOrderIds: string[];
  /** Bütün tutuş durumlarını yenile. */
  holdAll: boolean;
  /** Bildirim listesini yeniden çek. */
  refetchNotices: boolean;
}

/** Sinyallerin toplanma penceresi: art arda yazımlar tek çekmeye iner. */
export const LIVE_BATCH_WINDOW_MS = 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Kanal yükü → `LiveSignal`. Bozuk ya da bilinmeyen biçim `null` (yok sayılır). */
export function parseLiveSignal(raw: unknown): LiveSignal | null {
  if (!isRecord(raw)) return null;
  const kind = raw.kind;
  if (kind !== 'data' && kind !== 'hold' && kind !== 'notice') return null;
  const orderIds = Array.isArray(raw.order_ids)
    ? raw.order_ids.filter((id): id is string => typeof id === 'string' && id !== '')
    : [];
  const clientId = typeof raw.client_id === 'string' && raw.client_id !== '' ? raw.client_id : null;
  return { kind, orderIds, all: raw.all === true, clientId };
}

export interface SignalBatcherOptions {
  /** Bu istemcinin kimliği: kendi sinyalimiz yok sayılır (kendi yazımımız zaten invalidate ediyor). */
  ownClientId: () => string;
  onFlush: (batch: LiveBatch) => void;
  /** Her yabancı sinyalde, toplamadan önce (sipariş başına "son değişiklik" saati için). */
  onReceive?: (signal: LiveSignal) => void;
  windowMs?: number;
}

export interface SignalBatcher {
  push: (signal: LiveSignal) => void;
  /** Bekleyen sinyal varsa hemen boşalt. */
  flush: () => void;
  dispose: () => void;
}

/**
 * Sinyalleri ilkinden başlayan `windowMs` boyunca toplar, sonra TEK `onFlush` çağırır (sürekli yazımda bile en geç
 * pencere sonunda çeker). `data` ya da `all` → veri çekilir; her sinyalin siparişleri tutuş durumunu yeniler.
 */
export function createSignalBatcher(options: SignalBatcherOptions): SignalBatcher {
  const windowMs = options.windowMs ?? LIVE_BATCH_WINDOW_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let refetchData = false;
  let holdAll = false;
  let holdOrderIds = new Set<string>();
  let refetchNotices = false;

  function flush(): void {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (!refetchData && !holdAll && !refetchNotices && holdOrderIds.size === 0) return;
    const batch: LiveBatch = {
      refetchData,
      holdAll,
      holdOrderIds: holdAll ? [] : [...holdOrderIds],
      refetchNotices,
    };
    refetchData = false;
    holdAll = false;
    holdOrderIds = new Set();
    refetchNotices = false;
    options.onFlush(batch);
  }

  function push(signal: LiveSignal): void {
    if (signal.clientId !== null && signal.clientId === options.ownClientId()) return;
    options.onReceive?.(signal);
    if (signal.kind === 'notice') {
      refetchNotices = true;
    } else {
      if (signal.kind === 'data' || signal.all) refetchData = true;
      if (signal.all) holdAll = true;
      for (const id of signal.orderIds) holdOrderIds.add(id);
    }
    timer ??= setTimeout(flush, windowMs);
  }

  function dispose(): void {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    refetchData = false;
    holdAll = false;
    holdOrderIds = new Set();
    refetchNotices = false;
  }

  return { push, flush, dispose };
}

/**
 * Kanal durumu bekçisi: ilk `SUBSCRIBED` normaldir; sonraki her `SUBSCRIBED` bir kopma sonrası geri gelmedir ve
 * `onResubscribed` bir kez çağrılır (arada kaçan sinyaller kapanır: uyku, ağ kopması).
 */
export function createResubscribeGate(onResubscribed: () => void): (status: string) => void {
  let seen = false;
  return (status) => {
    if (status !== 'SUBSCRIBED') return;
    if (seen) onResubscribed();
    seen = true;
  };
}
