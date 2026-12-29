import KvStore from 'expo-sqlite/kv-store';
import { create } from 'zustand';

import { istanbulDayKey } from '@shared/domain/accountAccess';
import { entriesByDay, type CalendarEntry, type CalendarEntryInput } from '@shared/domain/calendarEntry';
import { deleteCalendarEntry, listCalendar, saveCalendarEntry, setCalendarEntryDone, type CalendarWriteError } from '../remote/calendar';
import { AUTH_ENABLED } from '../remote/config';
import { toRemoteFailure } from '../remote/errors';
import { useAuthStore } from './authStore';
import { isCustomerUnsent, syncWithTimeout } from './customerSync';

/**
 * Takvim: veri sunucuda, görülen günler telefonda (`kv-store`). Senkron tablolarına ve yedeğe girmez; çevrimdışı
 * yazılmaz, kuyruk yok. Müşteri verisidir: Çıkış Yap siler, yoldaki istek geri yazamaz.
 */
const STORAGE_KEY = 'perde.calendar';
/** Aralık verilmeyen okumada bugünden sonraki gün sayısı. */
export const CALENDAR_DAYS_AHEAD = 7;
/** Saklanan en çok gün; fazlasında en eski okunanlar düşer. */
const MAX_CACHED_DAYS = 120;
const DAY_MS = 86_400_000;

export interface CalendarDay {
  /** Günün sunucudan okunduğu an (ISO). */
  fetchedAt: string;
  entries: CalendarEntry[];
}

export type CalendarDays = Readonly<Record<string, CalendarDay>>;

/** `customer_pending`: müşteri henüz buluta gitmedi, sunucu tanımıyor. */
export type CalendarSaveError = CalendarWriteError | 'customer_pending';

interface CalendarStore {
  days: CalendarDays;
  /** Son okumanın hatası; başarıda `null`. */
  error: 'network' | 'unknown' | null;
  /** Son yazmanın başarı sözü (ekranda kısa süre durur). */
  notice: string | null;
  /** Saklanan günleri belleğe alır (ağ yok). */
  load: () => void;
  /** Aralık verilmezse bugün ve sonraki 7 gün. */
  refresh: (from?: string, to?: string) => Promise<void>;
  save: (id: string, input: CalendarEntryInput) => Promise<CalendarSaveError | null>;
  setDone: (id: string, done: boolean) => Promise<CalendarWriteError | null>;
  remove: (id: string) => Promise<CalendarWriteError | null>;
  setNotice: (notice: string | null) => void;
  clear: () => void;
}

export const addDays = (day: string, count: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY_MS).toISOString().slice(0, 10);

/** O günün kayıtları (saatliler sırayla, saatsizler sonda); gün hiç okunmadıysa `null` (bilinmiyor). */
export function dayAgenda(days: CalendarDays, day: string): CalendarEntry[] | null {
  const stored = days[day];
  if (stored === undefined) return null;
  return entriesByDay(stored.entries)[day] ?? [];
}

function readStored(): CalendarDays {
  try {
    const raw = KvStore.getItemSync(STORAGE_KEY);
    const value = raw === null ? null : (JSON.parse(raw) as { days?: CalendarDays });
    return value?.days ?? {};
  } catch {
    return {};
  }
}

function persist(days: CalendarDays): void {
  try {
    KvStore.setItemSync(STORAGE_KEY, JSON.stringify({ days }));
  } catch (error) {
    console.warn('Takvim listesi saklanamadı', error);
  }
}

function prune(days: Record<string, CalendarDay>): CalendarDays {
  const keys = Object.keys(days);
  if (keys.length <= MAX_CACHED_DAYS) return days;
  const kept = keys.sort((a, b) => days[b].fetchedAt.localeCompare(days[a].fetchedAt)).slice(0, MAX_CACHED_DAYS);
  return Object.fromEntries(kept.map((key) => [key, days[key]]));
}

/** Kaydı eski gününden alır; `next` verilirse (ve günü okunmuşsa) yerine koyar. */
function replaceEntry(days: CalendarDays, id: string, next: CalendarEntry | null): CalendarDays {
  return Object.fromEntries(
    Object.entries(days).map(([day, stored]) => {
      const others = stored.entries.filter((entry) => entry.id !== id);
      return [day, { ...stored, entries: next?.day === day ? [...others, next] : others }];
    })
  );
}

const findEntry = (days: CalendarDays, id: string): CalendarEntry | undefined =>
  Object.values(days)
    .flatMap((day) => day.entries)
    .find((entry) => entry.id === id);

function canRead(): boolean {
  if (!AUTH_ENABLED) return false;
  const { phase, access } = useAuthStore.getState();
  return phase === 'ready' && access?.kind !== 'locked';
}

/** İstek sırası: bir günü yalnız ondan sonra başlayan istek ezer. */
let sequence = 0;
/** Bundan önce başlayan okumalar yok sayılır (silme ya da yazma sonrası eski hâl geri gelmesin). */
let floor = 0;
/** Her silmede artar: çıkıştan sonra dönen yazma cevabı listeye dokunmaz. */
let generation = 0;
const writtenBy = new Map<string, number>();

export const useCalendarStore = create<CalendarStore>((set, get) => {
  /** Başarılı yazma: liste hemen güncellenir; öncesinde başlamış okuma eskisini geri getiremez. */
  function applyWrite(born: number, id: string, next: CalendarEntry | null): void {
    if (born !== generation) return;
    floor = sequence;
    get().load();
    const days = replaceEntry(get().days, id, next);
    set({ days });
    persist(days);
  }

  return {
    days: {},
    error: null,
    notice: null,

    load: () => {
      if (Object.keys(get().days).length === 0) set({ days: readStored() });
    },

    refresh: async (from = istanbulDayKey(Date.now()), to = addDays(from, CALENDAR_DAYS_AHEAD)) => {
      if (!canRead()) return;
      get().load();
      const mine = ++sequence;
      try {
        const entries = await listCalendar(from, to);
        if (mine <= floor) return;
        const fetchedAt = new Date().toISOString();
        const next: Record<string, CalendarDay> = { ...get().days };
        for (let day = from; day <= to; day = addDays(day, 1)) {
          if ((writtenBy.get(day) ?? 0) > mine) continue;
          writtenBy.set(day, mine);
          next[day] = { fetchedAt, entries: entries.filter((entry) => entry.day === day) };
        }
        const days = prune(next);
        set({ days, error: null });
        persist(days);
      } catch (error) {
        if (mine <= floor) return;
        set({ error: toRemoteFailure(error).kind === 'network' ? 'network' : 'unknown' });
      }
    },

    save: async (id, input) => {
      const born = generation;
      const unsent = input.customerId !== null && isCustomerUnsent(input.customerId);
      // Telefonda yeni açılan müşteri: önce eşitleme beklenir, yoksa sunucu tanımaz.
      if (unsent) await syncWithTimeout();
      const failure = await saveCalendarEntry(id, input);
      if (failure !== null) return failure === 'not_found' && unsent ? 'customer_pending' : failure;
      applyWrite(born, id, { ...input, id, doneAt: findEntry(get().days, id)?.doneAt ?? null });
      // Kayıt hiç okunmamış bir güne gitmiş ya da yoldaki okuma atılmış olabilir: o gün yeniden okunur.
      if (born === generation) void get().refresh(input.day, input.day);
      return null;
    },

    setDone: async (id, done) => {
      const born = generation;
      const failure = await setCalendarEntryDone(id, done);
      const current = findEntry(get().days, id);
      if (failure === null && current !== undefined) applyWrite(born, id, { ...current, doneAt: done ? new Date().toISOString() : null });
      return failure;
    },

    remove: async (id) => {
      const born = generation;
      const failure = await deleteCalendarEntry(id);
      if (failure === null) applyWrite(born, id, null);
      return failure;
    },

    setNotice: (notice) => set({ notice }),

    clear: () => {
      generation += 1;
      floor = ++sequence;
      writtenBy.clear();
      set({ days: {}, error: null, notice: null });
      try {
        KvStore.removeItemSync(STORAGE_KEY);
      } catch (error) {
        console.warn('Takvim listesi silinemedi', error);
      }
    },
  };
});
