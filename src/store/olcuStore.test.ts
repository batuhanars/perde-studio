import { useOlcuStore } from './olcuStore';

/** Her testten önce depoyu temiz duruma döndürür — Zustand store'u modül tekil (singleton). */
function depoyuSifirla() {
  useOlcuStore.setState({ odalar: [], seciliOdaId: null });
}

describe('olcuStore', () => {
  beforeEach(depoyuSifirla);

  it('odalar benzersiz id ile eklenir (expo-crypto test taklidi regresyonuna karşı bekçi)', () => {
    const { odaEkle } = useOlcuStore.getState();

    odaEkle();
    odaEkle();
    odaEkle();

    const idler = useOlcuStore.getState().odalar.map((oda) => oda.id);
    expect(new Set(idler).size).toBe(3);
  });

  it('odaEkle hiçbir şey sormadan "Oda N" adıyla ekler ve seçili yapar', () => {
    const { odaEkle } = useOlcuStore.getState();

    const id = odaEkle();

    const olusanOda = useOlcuStore.getState().odalar[0];
    expect(olusanOda.kod).toBe('Oda 1');
    expect(olusanOda.id).toBe(id);
    expect(useOlcuStore.getState().seciliOdaId).toBe(id);
  });

  it('oda silindikten sonra kalan + yeni odalar 0..n-1 aralığında kesintisiz ve benzersiz numaralanır', () => {
    const { odaEkle, odaSil } = useOlcuStore.getState();

    // G1 denetiminde bulunan senaryo: A(0) B(1) C(2) → odaSil(B) → odaEkle(D)
    // Düzeltmeden önce: A:0 C:2 D:2 — C ve D aynı sırada.
    odaEkle();
    odaEkle();
    odaEkle();

    const ikinci = useOlcuStore.getState().odalar.find((oda) => oda.kod === 'Oda 2')!;
    odaSil(ikinci.id);

    odaEkle();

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
  });

  it('"Oda N" numarası oda sayısından değil mevcut adların en büyüğünden türetilir — G1b senaryosu', () => {
    const { odaEkle, odaSil } = useOlcuStore.getState();

    // Oda 1, Oda 2, Oda 3 → sil Oda 2 → ekle → Oda 4 gelmeli (Oda 3 değil).
    // Sayıya göre türetilseydi (2 oda kaldı → +1) "Oda 3" üretilir, mevcut
    // "Oda 3" ile çakışırdı — sira'daki hatanın aynısı.
    odaEkle();
    odaEkle();
    odaEkle();

    const ikinci = useOlcuStore.getState().odalar.find((oda) => oda.kod === 'Oda 2')!;
    odaSil(ikinci.id);

    odaEkle();

    const kodlar = useOlcuStore.getState().odalar.map((oda) => oda.kod);
    expect(kodlar).toEqual(['Oda 1', 'Oda 3', 'Oda 4']);
  });

  it('elle adlandırılmış oda ("Salon") numaralandırmayı etkilemez', () => {
    const { odaEkle, odaYenidenAdlandir } = useOlcuStore.getState();

    const ilkId = odaEkle(); // "Oda 1"
    odaYenidenAdlandir(ilkId, 'Salon');

    // Listede artık "Oda N" kalıbına uyan tek bir ad yok ("Salon" uymuyor).
    // Sayıya göre türetilseydi ("1 oda var" → +1) "Oda 2" beklenirdi; doğrusu
    // "Oda 1" — çünkü hiçbir mevcut ad kalıba uymuyor.
    odaEkle();

    const kodlar = useOlcuStore.getState().odalar.map((oda) => oda.kod);
    expect(kodlar).toEqual(['Salon', 'Oda 1']);
  });

  it('odaYenidenAdlandir geçerli adı uygular', () => {
    const { odaEkle, odaYenidenAdlandir } = useOlcuStore.getState();

    const id = odaEkle();
    odaYenidenAdlandir(id, '  Mutfak  ');

    expect(useOlcuStore.getState().odalar[0].kod).toBe('Mutfak');
  });

  it('odaYenidenAdlandir boş/yalnız-boşluk adı reddeder, mevcut ad korunur', () => {
    const { odaEkle, odaYenidenAdlandir } = useOlcuStore.getState();

    const id = odaEkle(); // "Oda 1"
    odaYenidenAdlandir(id, '   ');

    expect(useOlcuStore.getState().odalar[0].kod).toBe('Oda 1');
  });

  it('silinen oda seçiliyse kalan ilk oda seçilir', () => {
    const { odaEkle, odaSil } = useOlcuStore.getState();

    const ilkId = odaEkle();
    odaEkle();

    useOlcuStore.getState().odaSec(ilkId);
    odaSil(ilkId);

    const kalan = useOlcuStore.getState().odalar;
    expect(useOlcuStore.getState().seciliOdaId).toBe(kalan[0].id);
  });

  it('son oda silinince seçim boşalır', () => {
    const { odaEkle, odaSil } = useOlcuStore.getState();

    const id = odaEkle();
    odaSil(id);

    expect(useOlcuStore.getState().odalar).toEqual([]);
    expect(useOlcuStore.getState().seciliOdaId).toBeNull();
  });

  it('pencereEkle seçili odaya şablondan bir pencere ekler', () => {
    const { odaEkle, pencereEkle } = useOlcuStore.getState();

    const id = odaEkle();
    pencereEkle('balkon_kapili');

    const oda = useOlcuStore.getState().odalar.find((o) => o.id === id)!;
    expect(oda.pencereler).toHaveLength(1);
    expect(oda.pencereler[0].sablonTipi).toBe('balkon_kapili');
    expect(oda.pencereler[0].genislikParcalari).toHaveLength(2);
    for (const parca of oda.pencereler[0].genislikParcalari) {
      expect(parca.genislik).toBeNull();
    }
  });

  it('pencereEkle seçili oda yokken hiçbir şey yapmaz (F0-2, contract §7d)', () => {
    // Hiç oda eklenmedi, seciliOdaId null.
    useOlcuStore.getState().pencereEkle('duz');

    expect(useOlcuStore.getState().odalar).toEqual([]);
  });

  it('pencereEkle sadece seçili odayı değiştirir, diğer odalara dokunmaz', () => {
    const { odaEkle, pencereEkle, odaSec } = useOlcuStore.getState();

    const birinciId = odaEkle();
    const ikinciId = odaEkle();
    odaSec(birinciId);

    pencereEkle('duz');

    const odalar = useOlcuStore.getState().odalar;
    const birinci = odalar.find((o) => o.id === birinciId)!;
    const ikinci = odalar.find((o) => o.id === ikinciId)!;
    expect(birinci.pencereler).toHaveLength(1);
    expect(ikinci.pencereler).toHaveLength(0);
  });
});
