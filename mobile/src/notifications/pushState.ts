/**
 * Bu cihazın bildirim seçimi ve sunucudaki kaydı (yalnız bu cihazda). Yerel hatırlatma kurucusu da buradan okur.
 */
export interface PushRecord {
  /** `null`: henüz sorulmadı (Bugün'deki kart görünür). */
  choice: 'on' | 'off' | null;
  /** Sunucuya yazılmış cihaz kaydı; yazılmadıysa `null`. */
  token: string | null;
  member: string | null;
  day: string | null;
  /** Cihaz kaydı geçersiz kılınamadı (internet yoktu): yeniden denenir. */
  stale: boolean;
}

export const EMPTY_PUSH_RECORD: PushRecord = { choice: null, token: null, member: null, day: null, stale: false };

const KEY = 'perde.push';

/** Tembel yükleme: bu modülü dolaylı import eden testler native depoyu çekmez. */
function store(): typeof import('expo-sqlite/kv-store').default {
  return (require('expo-sqlite/kv-store') as typeof import('expo-sqlite/kv-store')).default;
}

export function readPushRecord(): PushRecord {
  try {
    const raw = store().getItemSync(KEY);
    return raw === null ? EMPTY_PUSH_RECORD : { ...EMPTY_PUSH_RECORD, ...(JSON.parse(raw) as Partial<PushRecord>) };
  } catch {
    return EMPTY_PUSH_RECORD;
  }
}

export function writePushRecord(record: PushRecord): void {
  try {
    store().setItemSync(KEY, JSON.stringify(record));
  } catch (error) {
    console.warn('Bildirim ayarı yazılamadı', error);
  }
}

/** Bildirimi sunucu gönderiyor: yerel teslim hatırlatması kurulmaz. */
export function pushRegistered(): boolean {
  const record = readPushRecord();
  return record.choice === 'on' && record.token !== null;
}
