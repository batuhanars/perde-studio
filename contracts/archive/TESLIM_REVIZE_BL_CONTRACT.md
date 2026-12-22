# Teslim Revize BL — Tablet rapor ekranı — 2026-12-22

**Durum:** BİTTİ 2026-12-22 (PM: emülatör release APK — Rapor menüde, Bu ay; S1 Test #1e 2 m² × 3.000 = 6.000 TL + 1.000 nakit kapora + 500 havale: kilitsizken ciro 0, alınan 1.500 (türlü), Eksik ölçü 1; kilitlenince ciro 6.000, bekleyen 4.500 (1 işte), Dikey Stor 6.000 başta; Geçen ay ciro/alınan 0, bekleyen 4.500 aynı; arşivliyken sayılar aynı; iptal → ciro/alınan/bekleyen 0, iptal 1; iptal geri alındı; push).
**Kapsam:** tablet (`mobile/`) + saf hesap `shared/`. Panel bu turda YOK (hesap shared'da durur, panel ileride aynı fonksiyonu kullanır). **Migration yok, bulut şeması değişmez, paket yok** (grafik kütüphanesi yok; rakamlar kart/tablo).

## 1. Saf hesap: `shared/domain/report.ts`
`buildReport(input: { orders, range: { from: 'YYYY-MM-DD', to: 'YYYY-MM-DD' }, today: 'YYYY-MM-DD' }): Report`. Para hesabı için mevcut `orderMoney` kullanılır; kendi toplam formülü YAZILMAZ. İş durumu için `orderBadge` / `isOrderCancelled` / `isOrderLocked` kullanılır.
Silinmiş iş hiç girmez. **Arşivli iş girer** (arşiv silme değil, iş yine yapılmış iştir).

1. **Ciro** — `range` içinde `orderDate`i olan, **kilitli (Tamamlandı) ve iptal olmayan** işlerin `orderMoney` Genel Toplamı (iskonto düşülmüş, aksesuar dahil — Özet'teki Genel Toplam neyse o). Yanında iş sayısı. Fiyatı eksik satırı olan iş varsa sayısı ayrıca döner ("2 işte fiyatı eksik ürün var" notu için).
2. **Alınan para** — iptal OLMAYAN bütün işlerde (kilitli olsun olmasın): kapora (`deposit`) iş tarihi `range` içindeyse + her ödeme (`payments`) kendi `paidOn` tarihi `range` içindeyse. Toplam + ödeme türüne göre kırılım (`depositMethod`/`method`; türü boş olan "Belirtilmedi").
3. **Bekleyen tahsilat** — `range`den BAĞIMSIZ, bugünkü durum: kilitli ve iptal olmayan işlerde `orderMoney` Kalan > 0 olanların toplamı + iş sayısı.
4. **Açık işler** — `range`den bağımsız: rozet Taslak / Ölçü alınıyor / Eksik ölçü var olan (kilitsiz, iptal olmayan) iş sayısı, üç duruma kırılımlı. Ayrıca `range` içinde iptal edilen iş sayısı (`cancelledAt` tarihi).
5. **En çok satan ürün türleri** — Ciroya giren işlerde, siparişe dahil ürün katmanlarının satır tutarları ürün türüne göre toplanır (Tül, Fon, Güneşlik, Stor …, görünen adlar mevcut etiketlerden); tutar + adet (katman sayısı), tutara göre azalan, ilk 5. Aksesuar kalemleri türe girmez. Satır tutarı mevcut özet satır hesabından gelir (yeni fiyat kuralı yok).

İptal işte alınmış kapora/ödeme hiçbir rakama girmez (sahibi kararı).
Testler: her rakam için en az bir test; iptal hariç, arşivli dahil, kilitsiz işin cirodan hariç ama kaporasının alınan paraya dahil olması, aralık sınırları (from/to dahil), boş veri (hepsi 0, liste boş).

## 2. Ekran
- Sol menüde (`railItems`) Arşiv'in altına **"Rapor"**. Ekran salt okunur, yazma yok (salt okunur abonelikte de açılır).
- Üstte aralık çipleri: **Bu ay** (varsayılan) · **Geçen ay** · **Bu yıl** · **Tarih seç** (mevcut tarih seçici bileşeni ile başlangıç–bitiş). Seçili aralık metin olarak görünür ("1–31 Aralık 2026").
- Kartlar: Ciro · Alınan Para (türe göre küçük kırılım) · Bekleyen Tahsilat ("7 işte") · Açık İşler (3 durum kırılımı + "Bu aralıkta iptal: N"). "Bekleyen tahsilat" ve "Açık işler" kartlarında **"Bugün itibarıyla"** alt yazısı (aralıktan etkilenmediği anlaşılsın).
- Altta "En Çok Satan Ürünler" tablosu: tür · adet · tutar.
- Para biçimi mevcut TL biçimlendiricisiyle. Esnek yerleşim (kartlar oranla, dar ekranda alt alta), piksel sabiti yok, `TOUCH` kuralı.
- Hesap bellekte, store'daki işlerden (`useMemo`); sorgu yok.
- Hiç iş yoksa boş durum metni: "Bu aralıkta tamamlanmış iş yok." (kartlar yine 0 gösterir).

## 3. Kontroller
mobile tsc + jest (+ yeni testler). Panel dokunulmaz.

Kurallar: push yok, migration yok, emülatör/Gradle yok, paket yok, satır sonları korunur. Commit: `Teslim BL: rapor ekrani`. Rapor: commit, dosyalar, test sayısı, ürün türü etiketlerinin kaynağı, contract dışı gözlemler.

## Kabul (PM, emülatör release APK)
1. Menüde Rapor; Bu ay açılır.
2. Test firmasında rakamlar elle hesapla tutar (PM işleri tek tek Özet'ten toplar): ciro, alınan para, bekleyen, açık iş.
3. Aralık değişince ciro/alınan para değişir, bekleyen/açık değişmez.
4. Bir işi iptal et → cirodan ve alınan paradan düşer, "iptal: 1" görünür.
