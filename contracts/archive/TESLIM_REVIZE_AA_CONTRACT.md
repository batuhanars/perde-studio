# Teslim Revize AA: Fon Görünümü — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize Z. **Migration yok.** Kod `mobile/` altında.

Tek commit (`Teslim AA: ...`). Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdeci, 2026-11-04: "Fon sayfayı doldursun", gerçek fotoğraf (bağlı fon). Sahibi 11-05 onayı: Toplama kapalıysa düz ve alanı dolduran, Toplama açıksa fotoğraftaki gibi bağlı; perdeciye uygulamada gösterilecek.

## 1. Kök neden
`fonOutline` her fonu tek Bézier ile alt genişliğin yarısına indiriyor (`FON_BOTTOM_WIDTH_RATIO = 0.5`). Toplama yalnız bir elips ekliyor, şekli değiştirmiyor.

## 2. Kararlar — KİLİTLİ
1. **Toplama kapalı (`options.gather !== true`):** iç kenar düz iner, alt genişlik = üst genişlik. Fon kendi alanını doldurur.
2. **Toplama açık:** iç kenar iki eğri: üstten bağa daralır, bağdan alta genişler. Sabitler adlı ve açıklamalı:
   - bağ hizası `GATHER_HEIGHT_RATIO` (var olan 0.62),
   - bağda genişlik üstün `FON_TIED_WAIST_RATIO = 0.34`,
   - altta genişlik üstün `FON_TIED_BOTTOM_RATIO = 0.72`.
   Üst eğri kontrol noktası üst iç köşenin dikey altında (`0.35 × boy`), alt eğri kontrol noktası bağ noktasının dikey altında (`0.8 × boy`).
3. **Tek geometri kaynağı:** iç kenar `fonOutline` çıktısında quadratic parça listesi olur (düz fonda bir parça, bağlıda iki). `fonOutline`, `placement.options` üzerinden toplamayı okur. Şu tüketicilerin hepsi bu listeden okur, kendi hesabını yazmaz: `ProductLayerShapes.tsx` yolu, `sketchLayersSvg.ts` yolu, `fonSpanAtY`, `fonEdge`, `fonFoldLines`, `fonLabelSpan`, `productLayerHit`. `fonLabelSpan` ve kıvrım çizgileri gerçek şekli alsın diye çağıranlar `options`ı geçirir (`productLayerPlacements` etiket hesabı dahil).
4. **Kıvrım çizgileri:** dış kenar ile iç kenar arasındaki aynı karışım (`t`), parça parça. Bağda birleşir görünmeleri beklenen sonuçtur.
5. **Bağ çizimi:** var olan toplama elipsi aynen, bağ hizasında, o hizadaki genişlikle (`fonDetails`). Yeni şekil çizilmez. Ayrı renk verilmez.
6. **Süsler:** bordür, saçak, bulyon yeni iç kenarı izler (`fonEdge`). Düz fonda iç kenar dikey olur.
7. **Etiket:** fon yazısı gövde içinde kalır. Var olan dar hiza kuralı geçerli; alana sığmıyorsa bugünkü gibi gizlenir. Revize Z'de görülen olasılık: fon etiketi gövde altından taşmasın, testle bağlanır.
8. **Veri ve metin değişmez.** Toplama anahtarı ve ek kalem davranışı aynen. Fonsuz çizimler değişmez. Rustik yerleşimi değişmez.
9. **PDF TÜL yazısı (Revize Z kusuru):** teklif PDF'inde jaluzi + tülde TÜL yazısı, tülün kutu altında kalan kısa orta kutusunun alt çizgisine biniyor; tuvalde binmiyor. Nedeni bul, PDF'i tuvalle aynı sonuca getir. Tuval değişmez. Sebep geometri kararı gerektiriyorsa dur, raporla.
10. **Hata metni:** `useExportRunner.ts` "Belge hazırlanamadı" uyarısında teknik `error.message` kullanıcıya gösterilmez; ikinci satır `Lütfen tekrar deneyin.` olur. Hata `console.warn` ile günlüğe yazılır. Paylaşım uyarısı (`ShareUnavailableError`) aynen.

## 3. Testler
- Düz fon: üst ve alt genişlik eşit, sağ fon aynası.
- Bağlı fon: bağda ve altta beklenen genişlikler, `fonSpanAtY` bağ hizasında en dar; dışa taşma yok.
- `fonEdge`: bağlı iç kenarda parça sınırında süreklilik; normal yönü dışa.
- Kıvrım çizgileri parça sayısı kadar eğri, `svg` ve `Skia` aynı yolu üretir.
- Dokunma: bağın boş tarafına dokunma fonu seçmez; fon üzerine dokunma seçer.
- Etiket gövde içinde. Eski `FON_BOTTOM_WIDTH_RATIO` kalkar; değişen test beklentileri §4'e yazılır.
- Hata metni: teknik mesaj görünmez.

## 4. Dev notları
(dev doldurur)

## 5. PM doğrulaması (emülatör, release APK)
1. Toplama kapalı fon alanını dolduruyor; tuval ve PDF.
2. Toplama açık: bağlı şekil, elips bağda; tuval ve PDF. Sol, sağ, renkli.
3. Bordür, saçak, bulyon yeni kenarda.
4. FON yazısı içeride. PDF'te TÜL yazısı temiz.
5. Fona ve arkasındaki boşluğa dokunma doğru sonuç veriyor.
