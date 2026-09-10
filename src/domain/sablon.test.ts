import { SABLONLAR, sablonTanimiGetir, sablondanParcalarOlustur } from './sablon';
import type { SablonTipi } from './types';

describe('SABLONLAR', () => {
  it('types.ts SablonTipi ile birebir beş şablon içerir', () => {
    const tipler = SABLONLAR.map((s) => s.tip).sort();
    const beklenen: SablonTipi[] = ['balkon_kapili', 'duz', 'kademeli', 'kose', 'serbest'].sort() as SablonTipi[];
    expect(tipler).toEqual(beklenen);
  });
});

describe('sablonTanimiGetir — başlangıç parça sayısı (contract §7d, çıkarım)', () => {
  const vakalar: Array<[SablonTipi, number]> = [
    ['duz', 1],
    ['balkon_kapili', 2],
    ['kademeli', 2],
    ['kose', 2],
    ['serbest', 0],
  ];

  it.each(vakalar)('%s şablonu %i parça ile başlar', (tip, sayi) => {
    expect(sablonTanimiGetir(tip).baslangicParcaSayisi).toBe(sayi);
  });
});

describe('sablondanParcalarOlustur', () => {
  it('üretilen parçalar genislik: null ve ad: null doğar', () => {
    const parcalar = sablondanParcalarOlustur('balkon_kapili');
    expect(parcalar).toHaveLength(2);
    for (const parca of parcalar) {
      expect(parca.genislik).toBeNull();
      expect(parca.ad).toBeNull();
    }
  });

  it('serbest şablonu parçasız doğar', () => {
    expect(sablondanParcalarOlustur('serbest')).toEqual([]);
  });

  it('parçalar benzersiz id ile ve 0..n-1 sırasıyla doğar', () => {
    const parcalar = sablondanParcalarOlustur('kose');
    const idler = parcalar.map((p) => p.id);
    expect(new Set(idler).size).toBe(idler.length);
    expect(parcalar.map((p) => p.sira)).toEqual([0, 1]);
  });
});
