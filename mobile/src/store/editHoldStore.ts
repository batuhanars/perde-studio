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
 * (`mine`) ve düzenlenebilir ama "tutuşsuz" olanlar (`unheld`): bu siparişlerde tutuş ancak kullanıcı yazınca ya da
 * sipariş yeniden açılınca alınır. Kural: internet yok ya da çağrı başarısız olursa düzenlemeye İZİN VERİLİR (sahayı
 * engelleme); sunucu gerekirse gönderimi `edit_held` ile reddeder.
 */
/** `released`: kullanıcı "Düzenlemeye Aç" dedi (şerit söyler). `free`: kendiliğinden tazelemede boşta görüldü. */
export type UnheldReason = 'released' | 'free';

interface EditHoldStore {
  holders: Record<string, EditHoldHolder>;
  mine: Record<string, true>;
  unheld: Record<string, UnheldReason>;
  /** Tutuşu almayı dener; sonucuna göre sipariş salt okunura geçer ya da açılır. */
  claim: (orderId: string) => Promise<void>;
  /**
   * Kendiliğinden tazeleme (yabancı canlı sinyal, kopma sonrası, tutuş başkasındayken ya da sipariş tutuşsuzken öne
   * geliş): tutuşu ASLA ALMAZ, yalnız kimde olduğunu okur. Boştaysa sipariş düzenlenebilir ve tutuşsuz kalır.
   */
  peek: (orderId: string) => Promise<void>;
  /** Siparişi tutuş almadan düzenlenebilir bırakır (çekilen veri kilidi açtığında). */
  leaveUnheld: (orderId: string) => void;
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
/** Sipariş başına claim sayacı: okuma sürerken claim yapıldıysa okunan durum eskidir, yazılmaz. */
const claimCount = new Map<string, number>();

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

  async function peekNow(orderId: string): Promise<void> {
    if (!holdable(orderId)) return;
    const claimsBefore = claimCount.get(orderId) ?? 0;
    let result: EditClaimResult | null = null;
    try {
      result = await orderEditStatus(orderId);
    } catch {
      // Okunamadı: sahayı engelleme. Bildiğimiz kendi tutuşumuz kalır.
    }
    if ((claimCount.get(orderId) ?? 0) !== claimsBefore) return;
    set((state) => {
      if (result?.heldByMe) {
        return { holders: without(state.holders, orderId), mine: { ...state.mine, [orderId]: true }, unheld: without(state.unheld, orderId) };
      }
      const holder = result?.holder ?? null;
      if (holder !== null) return { holders: { ...state.holders, [orderId]: holder }, mine: without(state.mine, orderId) };
      const holders = without(state.holders, orderId);
      // Okunamadıysa ve tutuş bizdeyse değişen bir şey yok; yoksa tutuşsuz işaretlenir ki sonradan kendiliğinden alınmasın.
      if (result === null && state.mine[orderId]) return { holders };
      return { holders, mine: without(state.mine, orderId), unheld: { ...state.unheld, [orderId]: state.unheld[orderId] ?? 'free' } };
    });
  }

  async function claimNow(orderId: string): Promise<void> {
    if (!holdable(orderId)) return;
    claimCount.set(orderId, (claimCount.get(orderId) ?? 0) + 1);
    try {
      const result = await claimOrderEdit(orderId);
      if (isBlockedByOther(result) && result.holder !== null) {
        const { holder } = result;
        set((state) => ({ holders: { ...state.holders, [orderId]: holder }, mine: without(state.mine, orderId) }));
      } else {
        set((state) => ({
          holders: without(state.holders, orderId),
          mine: result.heldByMe ? { ...state.mine, [orderId]: true } : without(state.mine, orderId),
          unheld: without(state.unheld, orderId),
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
    unheld: {},

    claim: (orderId) => {
      const running = inFlight.get(orderId);
      if (running !== undefined) return running;
      const promise = claimNow(orderId).finally(() => inFlight.delete(orderId));
      inFlight.set(orderId, promise);
      return promise;
    },

    peek: peekNow,

    leaveUnheld: (orderId) =>
      set((state) => ({ unheld: { ...state.unheld, [orderId]: state.unheld[orderId] ?? 'free' } })),

    release: async (orderId) => {
      if (!canUseEditHolds()) return;
      try {
        await releaseOrderEdit(orderId);
        set((state) => ({ mine: without(state.mine, orderId), unheld: { ...state.unheld, [orderId]: 'released' } }));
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
        unheld: without(state.unheld, orderId),
      })),
  };
});

useEditHoldStore.subscribe((state) => setEditBlockedOrders(Object.keys(state.holders)));

/** Ekranlar için: bu sipariş başka istemcide düzenleniyor mu (salt okunur). */
export function useEditHolder(orderId: string | null): EditHoldHolder | null {
  return useEditHoldStore((state) => (orderId === null ? null : (state.holders[orderId] ?? null)));
}
