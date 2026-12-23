import { parseLiveSignal, type LiveSignal } from '@shared/sync/liveSignal';
import { getClient } from './client';
import { getClientId } from './clientId';

/**
 * Canlı izleme bağlantısı (Tablet Canlı B2 §2.1): firmanın özel Realtime kanalı `company:<id>`; panelin
 * `realLive.subscribe`'ı ile aynı davranış. Yetkiyi sunucudaki `realtime.messages` okuma politikası verir; yük yalnız
 * "değişti" sinyalidir, veri değil. Oturum belirteci kanala verilir ve yenilenince tekrar verilir. Kanal hatası
 * dışarıya yalnız durum olarak çıkar, kullanıcıya gösterilmez.
 */
export interface LiveHandlers {
  onSignal: (signal: LiveSignal) => void;
  /** Kanal durumu değişince (`SUBSCRIBED`, `CHANNEL_ERROR`, `TIMED_OUT`, `CLOSED`). */
  onStatus: (status: string) => void;
}

/** Bu istemcinin sinyallerini ayıklamak için (`sync_push` ve tutuş RPC'leriyle aynı kimlik). */
export const getLiveClientId = getClientId;

/**
 * Sökülmekte olan kanal. `channel()` aynı adlı kanal henüz listedeyse ONU geri verir; hızlı arka plan → ön geçişinde
 * yeni abonelik ölmekte olan kanala bağlanıp sessizce kopardı. Bu yüzden yeni kanal sökülme bitince kurulur.
 */
let removal: Promise<unknown> = Promise.resolve();

/** Döndürülen fonksiyon aboneliği bırakır. */
export function subscribeCompanyLive(companyId: string, handlers: LiveHandlers): () => void {
  const client = getClient();
  let stopped = false;
  let remove: (() => void) | null = null;

  const { data } = client.auth.onAuthStateChange((event, session) => {
    if (event === 'TOKEN_REFRESHED' && session) void client.realtime.setAuth(session.access_token);
  });

  void removal
    .then(() => client.realtime.setAuth())
    .catch(() => undefined)
    .then(() => {
      if (stopped) return;
      const channel = client.channel(`company:${companyId}`, { config: { private: true } });
      channel.on('broadcast', { event: 'changed' }, (message) => {
        const signal = parseLiveSignal(message.payload);
        if (signal && !stopped) handlers.onSignal(signal);
      });
      remove = () => {
        removal = client.removeChannel(channel).catch(() => undefined);
      };
      channel.subscribe((status) => {
        if (!stopped) handlers.onStatus(status);
      });
    })
    .catch(() => undefined);

  return () => {
    stopped = true;
    data.subscription.unsubscribe();
    remove?.();
  };
}

/** YALNIZ testler. */
export function resetLiveForTests(): void {
  removal = Promise.resolve();
}
