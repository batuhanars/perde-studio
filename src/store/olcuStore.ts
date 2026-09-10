import { create } from 'zustand';

import type { Oda } from '../domain/types';
import { yeniId } from '../lib/id';

/**
 * Ölçü Ekranı'nın tek domain deposu (contract §1: Zustand, `useState` değil).
 * Ekran ve component dosyaları domain verisini burada tutar; kendi state'lerini
 * yalnız geçici UI durumu (metin girişi taslağı vb.) için kullanabilir.
 */
interface OlcuStore {
  odalar: Oda[];
  seciliOdaId: string | null;
  /** Yeni oda ekler ve seçili yapar — usta odayı ekledikten sonra genelde onunla çalışır. */
  odaEkle: (kod: string) => void;
  /** Odayı siler. Silinen oda seçiliyse, kalan ilk oda seçilir; kalan yoksa seçim boşalır. */
  odaSil: (id: string) => void;
  odaSec: (id: string) => void;
}

export const useOlcuStore = create<OlcuStore>((set) => ({
  odalar: [],
  seciliOdaId: null,

  odaEkle: (kod) =>
    set((state) => {
      const yeniOda: Oda = {
        id: yeniId(),
        sira: state.odalar.length,
        kod,
        pencereler: [],
      };
      return {
        odalar: [...state.odalar, yeniOda],
        seciliOdaId: yeniOda.id,
      };
    }),

  odaSil: (id) =>
    set((state) => {
      const kalanlar = state.odalar.filter((oda) => oda.id !== id);
      const silinenSeciliydi = state.seciliOdaId === id;
      return {
        odalar: kalanlar,
        seciliOdaId: silinenSeciliydi ? (kalanlar[0]?.id ?? null) : state.seciliOdaId,
      };
    }),

  odaSec: (id) => set({ seciliOdaId: id }),
}));
