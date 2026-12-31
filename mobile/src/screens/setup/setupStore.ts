import { create } from 'zustand';

import { EMPTY_SETUP_RECORD, type SetupRecord } from '@shared/domain/setupState';

/**
 * Kurulum kaydı, üye başına, yalnız bu cihazda (bildirim seçimi deseni). Üyeye bağlı olduğundan Çıkış Yap'tan
 * sonra gelen üyeyi etkilemez.
 */
const KEY = 'perde.setup';

type Records = Record<string, SetupRecord>;

/** Tembel yükleme: bu modülü dolaylı import eden testler native depoyu çekmez. */
function kv(): typeof import('expo-sqlite/kv-store').default {
  return (require('expo-sqlite/kv-store') as typeof import('expo-sqlite/kv-store')).default;
}

function read(): Records {
  try {
    const raw = kv().getItemSync(KEY);
    return raw === null ? {} : (JSON.parse(raw) as Records);
  } catch {
    return {};
  }
}

function write(records: Records): void {
  try {
    kv().setItemSync(KEY, JSON.stringify(records));
  } catch (error) {
    console.warn('Kurulum kaydı yazılamadı', error);
  }
}

interface SetupStore {
  /** `null`: henüz okunmadı. */
  records: Records | null;
  load: () => void;
  patch: (member: string, change: Partial<SetupRecord>) => void;
  /** Kurulumun "Yeni Müşteri" düğmesi: Müşteriler ekranı kutuyu açıp isteği siler. Cihaza yazılmaz. */
  newCustomerRequested: boolean;
  requestNewCustomer: () => void;
  clearNewCustomerRequest: () => void;
}

export const useSetupStore = create<SetupStore>((set, get) => ({
  records: null,
  newCustomerRequested: false,
  requestNewCustomer: () => set({ newCustomerRequested: true }),
  clearNewCustomerRequest: () => set({ newCustomerRequested: false }),
  load: () => {
    if (get().records === null) set({ records: read() });
  },
  patch: (member, change) => {
    const records = get().records ?? read();
    const next = { ...records, [member]: { ...EMPTY_SETUP_RECORD, ...records[member], ...change } };
    set({ records: next });
    write(next);
  },
}));
