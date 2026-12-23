import { create } from 'zustand';

import { holderNameFromDetail, isBlockedByOther, type EditClaimResult, type EditHoldHolder } from '@shared/domain/editHold';
import { isOrderLockedOrCancelled } from '@shared/domain/order';
import { AUTH_ENABLED } from '../remote/config';
import { claimOrderEdit, orderEditStatus, releaseOrderEdit } from '../remote/editHold';
import { useAuthStore } from './authStore';
import { setEditBlockedOrders } from './editHoldGate';
import { useMeasurementStore } from './measurementStore';
import { readSyncCache } from './syncCache';

/**
 * Düzenleme tutuşu durumu (Web D1 §2b): tutuşu başkasında olan siparişler (`holders`), bu tabletin tuttukları
 * (`mine`) ve "Düzenlemeye Aç" ile bırakılanlar (`released`). Kural: internet yok ya da çağrı başarısız olursa
 * düzenlemeye İZİN VERİLİR (sahayı engelleme); sunucu gerekirse gönderimi `edit_held` ile reddeder.
 */
interface EditHoldStore {
  holders: Record<string, EditHoldHolder>;
  mine: Record<string, true>;
  released: Record<string, true>;
  /** Tutuşu almayı dener; sonucuna göre sipariş salt okunura geçer ya da açılır. */
  claim: (orderId: string) => Promise<void>;
  /**
   * Kendiliğinden tazeleme (öne geliş, canlı sinyal, kopma sonrası): `claim` gibidir, ama "Düzenlemeye Aç" ile
   * bırakılmış siparişte tutuş ALINMAZ, yalnız kimde olduğu okunur (şerit doğru görünsün).
   */
  reclaim: (orderId: string) => Promise<void>;
  /** "Düzenlemeye Aç": tutuşu bırakır, sipariş yerelde açık kalır. */
  release: (orderId: string) => Promise<void>;
  /** Sunucu gönderimi `edit_held` ile reddetti: siparişi hemen salt okunura al, ardından gerçek tutanı öğren. */
  markHeldByOther: (orderId: string, detail: string) => void;
  /** Sipariş tamamlandı / kapandı: bu sipariş için tutulan her durumu unut. */
  forget: (orderId: string) => void;
}

/** Tutuş çağrısı yapılabilir mi: anahtar açık, oturum hazır, hesap yazabiliyor, ilk eşitleme tamam. */
export function canUseEditHolds(): boolean {
  if (!AUTH_ENABLED) return false;
  const { phase, access } = useAuthStore.getState();
  if (phase !== 'ready' || access?.kind === 'locked' || access?.kind === 'readOnly') return false;
  return readSyncCache().initialSyncDone;
}

const without = <T,>(record: Record<string, T>, key: string): Record<string, T> => {
  if (!(key in record)) return record;
  const { [key]: _removed, ...rest } = record;
  return rest;
};

const inFlight = new Map<string, Promise<void>>();

export const useEditHoldStore = create<EditHoldStore>((set, get) => {
  /** Tutuş sorulabilir mi; tamamlanmış / iptal siparişin durumu unutulur. */
  function holdable(orderId: string): boolean {
    if (!canUseEditHolds()) return false;
    const order = useMeasurementStore.getState().orders.find((candidate) => candidate.id === orderId);
    if (order === undefined) return false;
    if (!isOrderLockedOrCancelled(order)) return true;
    get().forget(orderId);
    return false;
  }

  async function peek(orderId: string): Promise<void> {
    if (!holdable(orderId)) return;
    let result: EditClaimResult | null = null;
    try {
      result = await orderEditStatus(orderId);
    } catch {
      // Okunamadı: sahayı engelleme.
    }
    set((state) => {
      if (result?.heldByMe) return { holders: without(state.holders, orderId), mine: { ...state.mine, [orderId]: true }, released: without(state.released, orderId) };
      const holder = result?.holder ?? null;
      return { holders: holder === null ? without(state.holders, orderId) : { ...state.holders, [orderId]: holder } };
    });
  }

  async function claimNow(orderId: string): Promise<void> {
    if (!holdable(orderId)) return;
    try {
      const result = await claimOrderEdit(orderId);
      if (isBlockedByOther(result) && result.holder !== null) {
        const { holder } = result;
        set((state) => ({ holders: { ...state.holders, [orderId]: holder }, mine: without(state.mine, orderId) }));
      } else {
        set((state) => ({
          holders: without(state.holders, orderId),
          mine: result.heldByMe ? { ...state.mine, [orderId]: true } : without(state.mine, orderId),
          released: without(state.released, orderId),
        }));
      }
    } catch {
      // Ağ yok / sipariş henüz bulutta değil / hata: düzenlemeye izin ver. Tutuş sonraki fırsatta (eşitleme, öne geliş) denenir.
      set((state) => ({ holders: without(state.holders, orderId), mine: without(state.mine, orderId) }));
    }
  }

  return {
    holders: {},
    mine: {},
    released: {},

    claim: (orderId) => {
      const running = inFlight.get(orderId);
      if (running !== undefined) return running;
      const promise = claimNow(orderId).finally(() => inFlight.delete(orderId));
      inFlight.set(orderId, promise);
      return promise;
    },

    reclaim: (orderId) => (get().released[orderId] ? peek(orderId) : get().claim(orderId)),

    release: async (orderId) => {
      if (!canUseEditHolds()) return;
      try {
        await releaseOrderEdit(orderId);
        set((state) => ({ mine: without(state.mine, orderId), released: { ...state.released, [orderId]: true } }));
      } catch {
        // Bırakılamadı (ağ yok): tutuş yerinde kalır, kullanıcı yeniden dener.
      }
    },

    markHeldByOther: (orderId, detail) => {
      const fullName = holderNameFromDetail(detail) ?? 'Başkası';
      set((state) => ({
        holders: state.holders[orderId] ? state.holders : { ...state.holders, [orderId]: { memberId: '', fullName, clientKind: null, clientId: null, claimedAt: null, expiresAt: null } },
        mine: without(state.mine, orderId),
      }));
      void get().claim(orderId);
    },

    forget: (orderId) =>
      set((state) => ({
        holders: without(state.holders, orderId),
        mine: without(state.mine, orderId),
        released: without(state.released, orderId),
      })),
  };
});

useEditHoldStore.subscribe((state) => setEditBlockedOrders(Object.keys(state.holders)));

/** Ekranlar için: bu sipariş başka istemcide düzenleniyor mu (salt okunur). */
export function useEditHolder(orderId: string | null): EditHoldHolder | null {
  return useEditHoldStore((state) => (orderId === null ? null : (state.holders[orderId] ?? null)));
}
