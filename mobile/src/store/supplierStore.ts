import KvStore from 'expo-sqlite/kv-store';
import { create } from 'zustand';

import type { Supplier } from '@shared/domain/supplier';
import type { PushPayload } from '@shared/sync/pushPayload';
import { supplierDeletePayload, supplierPayload, withSupplierLink } from '@shared/sync/supplierWrite';
import { AUTH_ENABLED } from '../remote/config';
import { toRemoteFailure } from '../remote/errors';
import { listSuppliers, pushSuppliers, type SupplierPushError } from '../remote/suppliers';
import { useAuthStore } from './authStore';
import { isBrandUnsent, syncWithTimeout } from './customerSync';
import { useSyncStore } from './syncStore';
import { isReadOnlyMode } from './writeGate';

/**
 * Tedarikçiler (TT1): veri sunucuda, son okunan liste cihazda (`kv-store`), takvim kalıbı. Senkron tablolarına ve
 * yedeğe girmez; çevrimdışı yazılmaz, kuyruk yok. Liste firmaya bağlı saklanır; Çıkış Yap siler.
 */
const STORAGE_KEY = 'perde.suppliers';

export interface SupplierList {
  suppliers: Supplier[];
  /** Marka kimliği → bağlı tedarikçi kimliği. */
  links: Record<string, string>;
}

/** `brand_pending`: bağlanacak marka henüz buluta gitmedi. */
export type SupplierSaveError = SupplierPushError | 'brand_pending';

interface SupplierStore {
  /** `null`: hiç okunmadı. */
  data: SupplierList | null;
  company: string | null;
  error: 'network' | 'unknown' | null;
  /** Saklanan listeyi belleğe alır (ağ yok). */
  load: () => void;
  refresh: () => Promise<void>;
  /** Tedarikçi ve marka bağları tek yükte. Değişen bir şey yoksa `'unchanged'`. */
  save: (
    supplier: Supplier,
    previous: Supplier | undefined,
    brands: { add: readonly string[]; remove: readonly string[] }
  ) => Promise<SupplierSaveError | 'unchanged' | null>;
  setArchived: (supplier: Supplier, archivedAt: string | null) => Promise<SupplierPushError | null>;
  remove: (supplier: Supplier) => Promise<SupplierPushError | null>;
  clear: () => void;
}

const companyId = (): string | null => useAuthStore.getState().status?.companyId ?? null;

/** Panelin kuralı (`useOwnerWrite`): yalnız yönetici; salt okunur hesap yazamaz. */
function canWrite(): boolean {
  return AUTH_ENABLED && !isReadOnlyMode() && useAuthStore.getState().status?.role === 'owner';
}

function canRead(): boolean {
  if (!AUTH_ENABLED) return false;
  const { phase, access } = useAuthStore.getState();
  return phase === 'ready' && access?.kind !== 'locked';
}

function readStored(company: string | null): SupplierList | null {
  try {
    const raw = KvStore.getItemSync(STORAGE_KEY);
    const value = raw === null ? null : (JSON.parse(raw) as { company?: string; data?: SupplierList });
    return value !== null && value.company === company ? (value.data ?? null) : null;
  } catch {
    return null;
  }
}

function persist(company: string | null, data: SupplierList): void {
  try {
    KvStore.setItemSync(STORAGE_KEY, JSON.stringify({ company, data }));
  } catch (error) {
    console.warn('Tedarikçi listesi saklanamadı', error);
  }
}

/** İstek sırası; `floor`dan önce başlayan okuma yok sayılır (yazmadan önceki hâl geri gelmesin). */
let sequence = 0;
let floor = 0;
/** Her silmede artar: çıkıştan sonra dönen yazma cevabı listeye dokunmaz. */
let generation = 0;

export const useSupplierStore = create<SupplierStore>((set, get) => {
  async function write(payload: PushPayload, apply: (data: SupplierList) => SupplierList): Promise<SupplierPushError | null> {
    if (!canWrite()) return 'forbidden';
    const born = generation;
    const failure = await pushSuppliers(payload);
    if (born !== generation) return failure;
    if (failure === null) {
      floor = sequence;
      get().load();
      const data = apply(get().data ?? { suppliers: [], links: {} });
      set({ data });
      persist(get().company, data);
      // Sunucunun aynaladığı marka bilgisi (Sipariş Föyü) tablete insin.
      void useSyncStore.getState().syncNow();
    }
    // Reddedilen yazmada da: bir bölümü geçmiş olabilir, sunucudaki hâl okunur.
    void get().refresh();
    return failure;
  }

  const upsert = (list: Supplier[], next: Supplier): Supplier[] => [...list.filter((item) => item.id !== next.id), next];

  return {
    data: null,
    company: null,
    error: null,

    load: () => {
      const company = companyId();
      if (get().data !== null && get().company === company) return;
      set({ company, data: readStored(company), error: null });
    },

    refresh: async () => {
      if (!canRead()) return;
      get().load();
      const born = generation;
      const mine = ++sequence;
      try {
        const read = await listSuppliers();
        if (born !== generation || mine <= floor) return;
        floor = mine - 1;
        const data = { suppliers: read.suppliers, links: Object.fromEntries(read.brandSupplierIds) };
        set({ data, error: null });
        persist(get().company, data);
      } catch (error) {
        if (born !== generation || mine <= floor) return;
        set({ error: toRemoteFailure(error).kind === 'network' ? 'network' : 'unknown' });
      }
    },

    save: async (supplier, previous, brands) => {
      if (!canWrite()) return 'forbidden';
      const born = generation;
      const touched = [...brands.add, ...brands.remove];
      // Yeni açılan marka: önce eşitleme beklenir, yoksa sunucu tanımaz.
      if (touched.some(isBrandUnsent)) {
        await syncWithTimeout();
        if (born !== generation) return 'unknown';
        if (touched.some(isBrandUnsent)) return 'brand_pending';
      }
      let payload = supplierPayload(supplier, previous);
      for (const id of brands.add) payload = withSupplierLink(payload, id, supplier.id);
      for (const id of brands.remove) payload = withSupplierLink(payload, id, null);
      if (Object.keys(payload.tables).length === 0) return 'unchanged';
      return write(payload, (data) => {
        const links = Object.fromEntries(Object.entries(data.links).filter(([brandId]) => !brands.remove.includes(brandId)));
        for (const id of brands.add) links[id] = supplier.id;
        return { suppliers: upsert(data.suppliers, supplier), links };
      });
    },

    setArchived: (supplier, archivedAt) => {
      const next = { ...supplier, archivedAt };
      return write(supplierPayload(next, supplier), (data) => ({ ...data, suppliers: upsert(data.suppliers, next) }));
    },

    remove: async (supplier) => {
      // Markası olan silinmez (sunucu da reddeder).
      if (Object.values(get().data?.links ?? {}).includes(supplier.id)) return 'rejected';
      return write(supplierDeletePayload(supplier), (data) => ({
        ...data,
        suppliers: data.suppliers.filter((item) => item.id !== supplier.id),
      }));
    },

    clear: () => {
      generation += 1;
      floor = ++sequence;
      set({ data: null, company: null, error: null });
      try {
        KvStore.removeItemSync(STORAGE_KEY);
      } catch (error) {
        console.warn('Tedarikçi listesi silinemedi', error);
      }
    },
  };
});
