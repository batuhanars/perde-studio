import { useOlcuStore } from './olcuStore';

/** Her testten önce depoyu temiz duruma döndürür — Zustand store'u modül tekil (singleton). */
function depoyuSifirla() {
  useOlcuStore.setState({ odalar: [], seciliOdaId: null });
}

describe('olcuStore', () => {
  beforeEach(depoyuSifirla);

  it('odalar benzersiz id ile eklenir (expo-crypto test taklidi regresyonuna karşı bekçi)', () => {
    const { odaEkle } = useOlcuStore.getState();

    odaEkle('A');
    odaEkle('B');
    odaEkle('C');

    const idler = useOlcuStore.getState().odalar.map((oda) => oda.id);
    expect(new Set(idler).size).toBe(3);
  });

  it('oda silindikten sonra kalan + yeni odalar 0..n-1 aralığında kesintisiz ve benzersiz numaralanır', () => {
    const { odaEkle, odaSil } = useOlcuStore.getState();

    // G1 denetiminde bulunan senaryo: A(0) B(1) C(2) → odaSil(B) → odaEkle(D)
    // Düzeltmeden önce: A:0 C:2 D:2 — C ve D aynı sırada.
    odaEkle('A');
    odaEkle('B');
    odaEkle('C');

    const b = useOlcuStore.getState().odalar.find((oda) => oda.kod === 'B')!;
    odaSil(b.id);

    odaEkle('D');

    const sonOdalar = useOlcuStore.getState().odalar;
    const siralar = sonOdalar.map((oda) => oda.sira);

    // Benzersiz: hiçbir iki odanın sira'sı çakışmıyor.
    expect(new Set(siralar).size).toBe(siralar.length);

    // Kesintisiz: küçükten büyüğe sıralanınca tam olarak {0, 1, ..., n-1}.
    const beklenenSiralar = Array.from({ length: siralar.length }, (_, i) => i);
    expect([...siralar].sort((a, z) => a - z)).toEqual(beklenenSiralar);

    // Gösterim sırasıyla aynı: dizideki konum === sira.
    sonOdalar.forEach((oda, index) => {
      expect(oda.sira).toBe(index);
    });

    expect(sonOdalar.map((oda) => oda.kod)).toEqual(['A', 'C', 'D']);
  });

  it('silinen oda seçiliyse kalan ilk oda seçilir', () => {
    const { odaEkle, odaSil } = useOlcuStore.getState();

    odaEkle('A');
    odaEkle('B');

    const a = useOlcuStore.getState().odalar[0];
    useOlcuStore.getState().odaSec(a.id);

    odaSil(a.id);

    const kalan = useOlcuStore.getState().odalar;
    expect(useOlcuStore.getState().seciliOdaId).toBe(kalan[0].id);
  });

  it('son oda silinince seçim boşalır', () => {
    const { odaEkle, odaSil } = useOlcuStore.getState();

    odaEkle('A');
    const a = useOlcuStore.getState().odalar[0];

    odaSil(a.id);

    expect(useOlcuStore.getState().odalar).toEqual([]);
    expect(useOlcuStore.getState().seciliOdaId).toBeNull();
  });
});
