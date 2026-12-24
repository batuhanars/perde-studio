import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

/**
 * Rapor PIN'i (Teslim Revize BO): tableti eline alan müşteri Rapor'u yanlışlıkla açmasın. Yalnız bu tablette durur
 * (Android Keystore), buluta ve yedeğe girmez. PIN'in kendisi değil tuzlu özeti saklanır.
 *
 * Depo okunamazsa PIN "açık" sayılır (kapalı tarafa düşer); hesap parolasıyla sıfırlanabilir.
 */
export const PIN_LENGTH = 4;
/** Üst üste bu kadar yanlıştan sonra kısa bekleme. */
export const MAX_PIN_ATTEMPTS = 5;
export const PIN_WAIT_MS = 30_000;

const STORAGE_KEY = 'perde.reportPin';

interface PinRecord {
  salt: string;
  hash: string;
}

export type ReportPinStatus = 'loading' | 'off' | 'on';
export type PinCheck = 'ok' | 'wrong' | 'wait';

interface ReportPinStore {
  status: ReportPinStatus;
  /** Yanlış deneme sayısı ve beklemenin bitişi (ms); ekrandan çıkıp girmek sıfırlamaz. */
  failures: number;
  waitUntil: number;
  load: () => Promise<void>;
  setPin: (pin: string) => Promise<void>;
  verify: (pin: string) => Promise<PinCheck>;
  clear: () => Promise<void>;
}

export function isValidPin(pin: string): boolean {
  return pin.length === PIN_LENGTH && /^\d+$/.test(pin);
}

function hashPin(pin: string, salt: string): Promise<string> {
  return digestStringAsync(CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

function parseRecord(raw: string): PinRecord | null {
  try {
    const value = JSON.parse(raw) as Partial<PinRecord>;
    return typeof value.salt === 'string' && typeof value.hash === 'string' ? { salt: value.salt, hash: value.hash } : null;
  } catch {
    return null;
  }
}

export const useReportPinStore = create<ReportPinStore>((set, get) => ({
  status: 'loading',
  failures: 0,
  waitUntil: 0,

  load: async () => {
    if (get().status !== 'loading') return;
    let next: ReportPinStatus = 'on';
    try {
      next = (await SecureStore.getItemAsync(STORAGE_KEY)) === null ? 'off' : 'on';
    } catch (error) {
      console.warn('Rapor PIN okunamadı', error);
    }
    // Okuma sürerken PIN konmuş ya da kaldırılmış olabilir: yeni durum ezilmez.
    if (get().status === 'loading') set({ status: next });
  },

  setPin: async (pin) => {
    if (!isValidPin(pin)) throw new Error('invalid pin');
    const salt = randomUUID();
    await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify({ salt, hash: await hashPin(pin, salt) }));
    set({ status: 'on', failures: 0, waitUntil: 0 });
  },

  verify: async (pin) => {
    if (Date.now() < get().waitUntil) return 'wait';
    let record: PinRecord | null = null;
    try {
      const raw = await SecureStore.getItemAsync(STORAGE_KEY);
      record = raw === null ? null : parseRecord(raw);
    } catch (error) {
      console.warn('Rapor PIN okunamadı', error);
    }
    if (record !== null && (await hashPin(pin, record.salt)) === record.hash) {
      set({ failures: 0, waitUntil: 0 });
      return 'ok';
    }
    const failures = get().failures + 1;
    if (failures < MAX_PIN_ATTEMPTS) {
      set({ failures });
      return 'wrong';
    }
    set({ failures: 0, waitUntil: Date.now() + PIN_WAIT_MS });
    return 'wait';
  },

  clear: async () => {
    await SecureStore.deleteItemAsync(STORAGE_KEY);
    set({ status: 'off', failures: 0, waitUntil: 0 });
  },
}));
