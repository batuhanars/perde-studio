import KvStore from 'expo-sqlite/kv-store';
import { create } from 'zustand';

import { istanbulDayKey } from '@shared/domain/accountAccess';
import { entriesByDay, type CalendarEntry } from '@shared/domain/calendarEntry';
import { listCalendar } from '../remote/calendar';
import { AUTH_ENABLED } from '../remote/config';
import { toRemoteFailure } from '../remote/errors';
import { useAuthStore } from './authStore';

/**
 * Takvim (AT4): veri sunucuda, son görülen liste telefonda (`kv-store`). Senkron tablolarına ve yedeğe girmez.
 * Müşteri verisidir: Çıkış Yap siler, yoldaki istek geri yazamaz.
 */
const STORAGE_KEY = 'perde.calendar';
/** Bugünden sonra okunan gün sayısı. */
export const CALENDAR_DAYS_AHEAD = 7;
const DAY_MS = 86_400_000;

export interface CalendarCache {
  from: string;
  to: string;
  /** Listenin sunucudan okunduğu an (ISO). */
  fetchedAt: string;
  entries: CalendarEntry[];
}

interface CalendarStore {
  cache: CalendarCache | null;
  /** Son okumanın hatası; başarıda `null`. */
  error: 'network' | 'unknown' | null;
  loading: boolean;
  /** Saklanan listeyi belleğe alır (ağ yok). */
  load: () => void;
  refresh: () => Promise<void>;
  clear: () => void;
}

const addDays = (day: string, count: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY_MS).toISOString().slice(0, 10);

/** O günün kayıtları (saatliler sırayla, saatsizler sonda); gün saklanan aralıkta değilse `null` (bilinmiyor). */
export function todayAgenda(cache: CalendarCache | null, today: string): CalendarEntry[] | null {
  if (cache === null || today < cache.from || today > cache.to) return null;
  return entriesByDay(cache.entries)[today] ?? [];
}

function readCache(): CalendarCache | null {
  try {
    const raw = KvStore.getItemSync(STORAGE_KEY);
    if (raw === null) return null;
    const value = JSON.parse(raw) as Partial<CalendarCache>;
    return typeof value.from === 'string' && typeof value.to === 'string' && typeof value.fetchedAt === 'string' && Array.isArray(value.entries)
      ? (value as CalendarCache)
      : null;
  } catch {
    return null;
  }
}

function canRead(): boolean {
  if (!AUTH_ENABLED) return false;
  const { phase, access } = useAuthStore.getState();
  return phase === 'ready' && access?.kind !== 'locked';
}

/** Her okuma ve silme sırayı ilerletir: yalnız en son isteğin cevabı yazılır. */
let sequence = 0;

export const useCalendarStore = create<CalendarStore>((set, get) => ({
  cache: null,
  error: null,
  loading: false,

  load: () => {
    if (get().cache === null) set({ cache: readCache() });
  },

  refresh: async () => {
    if (!canRead()) return;
    get().load();
    const mine = ++sequence;
    const from = istanbulDayKey(Date.now());
    const to = addDays(from, CALENDAR_DAYS_AHEAD);
    set({ loading: true });
    try {
      const entries = await listCalendar(from, to);
      if (mine !== sequence) return;
      const cache: CalendarCache = { from, to, fetchedAt: new Date().toISOString(), entries };
      set({ cache, error: null, loading: false });
      try {
        KvStore.setItemSync(STORAGE_KEY, JSON.stringify(cache));
      } catch (error) {
        console.warn('Takvim listesi saklanamadı', error);
      }
    } catch (error) {
      if (mine !== sequence) return;
      set({ error: toRemoteFailure(error).kind === 'network' ? 'network' : 'unknown', loading: false });
    }
  },

  clear: () => {
    sequence += 1;
    set({ cache: null, error: null, loading: false });
    try {
      KvStore.removeItemSync(STORAGE_KEY);
    } catch (error) {
      console.warn('Takvim listesi silinemedi', error);
    }
  },
}));
