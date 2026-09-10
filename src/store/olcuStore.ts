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

/**
 * Odaları gösterim sırasıyla aynı şekilde, 0..n-1 aralığında kesintisiz
 * yeniden numaralar (G1 denetimi, madde 2).
 *
 * Neden gerekli: `sira` isterler §5'in sıralama alanı, Faz 1'de SQLite'a
 * yazılıp imalat föyünün satır sırasını belirleyecek. Diziden bir oda
 * silindiğinde geri kalanların `sira`'sı olduğu gibi bırakılırsa boşluk
 * kalır; yeni bir oda `state.odalar.length`'ten `sira` alınca da bu boşluğun
 * ötesindeki bir değerle çakışabilir (`A:0 C:2` + yeni `D` → `D:2`, `C` ile
 * çakışıyor). `ORDER BY sira` bu durumda belirsiz sonuç verir. Bu yüzden her
 * ekleme/silmeden sonra tüm dizi burada yeniden numaralanır — çağıran taraf
 * `sira` hesaplamaz.
 */
function yenidenSirala(odalar: Oda[]): Oda[] {
  return odalar.map((oda, index) => (oda.sira === index ? oda : { ...oda, sira: index }));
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
        odalar: yenidenSirala([...state.odalar, yeniOda]),
        seciliOdaId: yeniOda.id,
      };
    }),

  odaSil: (id) =>
    set((state) => {
      const kalanlar = yenidenSirala(state.odalar.filter((oda) => oda.id !== id));
      const silinenSeciliydi = state.seciliOdaId === id;
      return {
        odalar: kalanlar,
        seciliOdaId: silinenSeciliydi ? (kalanlar[0]?.id ?? null) : state.seciliOdaId,
      };
    }),

  odaSec: (id) => set({ seciliOdaId: id }),
}));
