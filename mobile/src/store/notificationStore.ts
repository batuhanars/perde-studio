import { create } from 'zustand';

import type { AppNotification } from '@shared/domain/notifications';
import { AUTH_ENABLED } from '../remote/config';
import { toRemoteFailure } from '../remote/errors';
import { listNotifications, markNotificationsRead } from '../remote/notifications';
import { shownOnTablet } from '../screens/notifications/notificationView';
import { useAuthStore } from './authStore';

/**
 * Bildirim listesi (Tablet N3, contract §3). YALNIZ BELLEKTE; çıkışta temizlenir. Sipariş bildirimleri, destek cevabı
 * ve duyuru tutulur (`shownOnTablet`): abonelik bildirimi tablette gösterilmez (şeridi zaten var).
 */
interface NotificationStore {
  items: AppNotification[];
  /** En az bir başarılı çekme oldu: hata artık listeyi gizlemez. */
  loaded: boolean;
  /** Son çekmenin hatası. */
  error: 'network' | 'unknown' | null;
  /** Tablette anlık bildirime dokunuldu: zil kutusu açılsın (`TappedNoticePanel`). */
  panelRequested: boolean;
  requestPanel: (requested: boolean) => void;
  refresh: () => Promise<void>;
  /** İyimser: hemen okundu görünür; sunucu reddederse yeniden çekilir. */
  markRead: (ids: string[]) => Promise<void>;
  markAllRead: () => Promise<void>;
  clear: () => void;
}

/** Oturum hazır ve kilitli değil (salt okunur hesap bildirimlerini görür). */
export function canUseNotifications(): boolean {
  if (!AUTH_ENABLED) return false;
  const { phase, access } = useAuthStore.getState();
  return phase === 'ready' && access?.kind !== 'locked';
}

/** `clear` sonrası yoldaki cevaplar yazılmasın (başka hesabın listesi görünmez). */
let generation = 0;
let inFlight: Promise<void> | null = null;
let queued = false;

export const useNotificationStore = create<NotificationStore>((set, get) => {
  async function fetchOnce(): Promise<void> {
    const mine = generation;
    try {
      const list = await listNotifications();
      if (mine !== generation) return;
      set({ items: list.items.filter(shownOnTablet), loaded: true, error: null });
    } catch (error) {
      if (mine !== generation) return;
      set({ error: toRemoteFailure(error).kind === 'network' ? 'network' : 'unknown' });
    }
  }

  return {
    items: [],
    loaded: false,
    error: null,
    panelRequested: false,

    requestPanel: (panelRequested) => set({ panelRequested }),

    refresh: () => {
      if (!canUseNotifications()) return Promise.resolve();
      if (inFlight !== null) {
        queued = true;
        return inFlight;
      }
      const run = (async () => {
        do {
          queued = false;
          await fetchOnce();
        } while (queued);
      })().finally(() => {
        if (inFlight === run) inFlight = null;
      });
      inFlight = run;
      return run;
    },

    markRead: async (ids) => {
      const unread = get()
        .items.filter((item) => item.readAt === null && ids.includes(item.id))
        .map((item) => item.id);
      if (unread.length === 0 || !canUseNotifications()) return;
      const at = new Date().toISOString();
      set((state) => ({ items: state.items.map((item) => (unread.includes(item.id) ? { ...item, readAt: at } : item)) }));
      // Yoldaki çekme işareti görmeden dönebilir: bitince bir kez daha çek.
      if (inFlight !== null) queued = true;
      try {
        await markNotificationsRead(unread);
        if (inFlight !== null) queued = true;
      } catch {
        void get().refresh();
      }
    },

    markAllRead: () => get().markRead(get().items.map((item) => item.id)),

    clear: () => {
      generation += 1;
      inFlight = null;
      queued = false;
      set({ items: [], loaded: false, error: null, panelRequested: false });
    },
  };
});
