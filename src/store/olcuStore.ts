import { create } from 'zustand';

import { sablondanParcalarOlustur } from '../domain/sablon';
import type { Oda, Pencere, SablonTipi } from '../domain/types';
import { yeniId } from '../lib/id';
import { gecerliOdaKodu } from '../lib/odaKodu';

/**
 * Ölçü Ekranı'nın tek domain deposu (contract §1: Zustand, `useState` değil).
 * Ekran ve component dosyaları domain verisini burada tutar; kendi state'lerini
 * yalnız geçici UI durumu (metin girişi taslağı vb.) için kullanabilir.
 */
interface OlcuStore {
  odalar: Oda[];
  seciliOdaId: string | null;
  /**
   * Yeni oda ekler, adını kendisi üretir (`Oda N`) ve seçili yapar. Yeni odanın
   * id'sini döndürür — ekran bunu isim alanını odaklamak için kullanır (contract
   * §7b: ekleme sonrası isim alanı otomatik odaklanır). Odaklanma sinyali
   * store'da tutulmaz, bu yalnız çağırana bir dönüş değeri.
   */
  odaEkle: () => string;
  /** Odayı siler. Silinen oda seçiliyse, kalan ilk oda seçilir; kalan yoksa seçim boşalır. */
  odaSil: (id: string) => void;
  odaSec: (id: string) => void;
  /**
   * Odayı yeniden adlandırır. Boş/yalnız-boşluk ad kabul edilmez — bu
   * durumda oda mevcut adını korur, hiçbir değişiklik uygulanmaz (contract
   * §7b: "ad boş bırakılırsa Oda N geri gelir, boş adlı oda oluşmaz"; yeni
   * oluşan odanın adı zaten `Oda N` biçiminde olduğundan, boş girişte o adı
   * korumak bu kuralı karşılar).
   */
  odaYenidenAdlandir: (id: string, kod: string) => void;
  /**
   * Seçili odaya şablondan bir pencere ekler (F0-2, contract §7d). Seçili
   * oda yoksa hiçbir şey yapmaz — akış seçili oda olmadan başlamaz. UI zaten
   * bu girişi seçili oda yokken göstermez; burada da savunma amaçlı korunur.
   */
  pencereEkle: (sablonTipi: SablonTipi) => void;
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

/** `Oda N` adlarını yakalar. Elle adlandırılmış odalar (`Salon`) eşleşmez. */
const ODA_N_KALIBI = /^Oda (\d+)$/;

/**
 * Sıradaki `Oda N` adını üretir (G1b, contract §7b).
 *
 * Numara oda **sayısından** türetilmez — `sira`'daki hatanın aynısına düşer:
 * silme sonrası çakışır (`Oda 1, Oda 2, Oda 3` → sil `Oda 2` → sayıya göre
 * "2 oda var" denip `Oda 3` üretilirse mevcut `Oda 3` ile çakışır). Bunun
 * yerine mevcut adlar `^Oda (\d+)$` kalıbıyla taranır, en büyük numara
 * bulunur, bir fazlası verilir. `Number(eslesme[1])` burada bir ölçü değeri
 * değil — regex zaten yalnız rakam yakalıyor — bu yüzden `parseNum`'ın
 * kapsamına girmiyor (contract §5.3 ölçü metni ayrıştırmasıyla ilgili).
 */
function sonrakiOdaAdi(mevcutAdlar: readonly string[]): string {
  let enBuyukNumara = 0;
  for (const ad of mevcutAdlar) {
    const eslesme = ODA_N_KALIBI.exec(ad);
    if (eslesme === null) continue;
    const numara = Number(eslesme[1]);
    if (numara > enBuyukNumara) enBuyukNumara = numara;
  }
  return `Oda ${enBuyukNumara + 1}`;
}

export const useOlcuStore = create<OlcuStore>((set) => ({
  odalar: [],
  seciliOdaId: null,

  odaEkle: () => {
    const id = yeniId();
    set((state) => {
      const yeniOda: Oda = {
        id,
        sira: state.odalar.length,
        kod: sonrakiOdaAdi(state.odalar.map((oda) => oda.kod)),
        pencereler: [],
      };
      return {
        odalar: yenidenSirala([...state.odalar, yeniOda]),
        seciliOdaId: yeniOda.id,
      };
    });
    return id;
  },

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

  odaYenidenAdlandir: (id, kod) => {
    const gecerliKod = gecerliOdaKodu(kod);
    if (gecerliKod === null) return; // bos/yalniz-bosluk: mevcut ad korunur, degisiklik yok
    set((state) => ({
      odalar: state.odalar.map((oda) => (oda.id === id ? { ...oda, kod: gecerliKod } : oda)),
    }));
  },

  pencereEkle: (sablonTipi) =>
    set((state) => {
      const seciliId = state.seciliOdaId;
      if (seciliId === null) return {}; // secili oda yoksa akis baslamaz (contract SS7d)
      return {
        odalar: state.odalar.map((oda) => {
          if (oda.id !== seciliId) return oda;
          const yeniPencere: Pencere = {
            id: yeniId(),
            sira: oda.pencereler.length,
            sablonTipi,
            genislikParcalari: sablondanParcalarOlustur(sablonTipi),
            yukseklikNoktalari: [],
            isaretler: [],
            urunKatmanlari: [],
          };
          return { ...oda, pencereler: [...oda.pencereler, yeniPencere] };
        }),
      };
    }),
}));
