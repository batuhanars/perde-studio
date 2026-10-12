# Form Klavye Düzeltmesi — Contract

**Tarih:** 2026-10-12 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** `archive/SIPARIS_OZETI_CONTRACT.md` O2 sonucu gözlemi: SM-X210 yatay, aksesuar formunda klavye açıkken Miktar/Birim Fiyat alanları kutunun görünür kısmının dışında kalıyor; yazılan rakam görünmeyen alana gidiyor (PM cihazda yanlışlıkla "1825018" girdi). Aynı `FormModal` kullanan kumaş ve pile formlarında da var. Sahibi: önce bu düzeltilsin.

## Kök neden (PM)
`src/components/shared/FormModal.tsx` klavye yüksekliğini dış kapsayıcıya `paddingBottom` olarak yazıyor; kutu küçülüyor, gövde `ScrollView` küçülüyor, ama **odaklanan alan görünür alana kaydırılmıyor**. Yatay ekranda klavye ekranın yarısından fazlasını kapladığı için alttaki alanlar kaydırma alanının dışında kalıyor.

## Karar: KİLİTLİ
**K1. Odaklanan alan her zaman görünür.** `FormModal` içindeki bir `TextInput` odaklandığında (ve klavye açıldığında/boyutu değiştiğinde) gövde `ScrollView`, o alanı (etiketiyle birlikte) görünür alana kaydırır. Klavye kapanınca kutu bugünkü düzene döner.
- Tek yerde, `FormModal`'da çözülür; çağıranlar (`FabricFormBox`, `PleatTypeFormBox`, `AccessoryFormBox`) mümkünse hiç değişmez. Çağıranın alanlarına tek tek ref/onFocus eklemek gerekiyorsa bu da kabul, ama ortak bir mekanizma (ör. `FormModal`'ın verdiği bir `onFieldFocus` / sarmalayıcı `FormField` ya da `TextInput.State.currentlyFocusedInput()` + `measureLayout` ile kaydırma) tercih edilir; kopya kaydırma kodu yazılmaz.
- Başlık şeridi ve "Kaydet" düğmesi klavye açıkken de görünür kalır (bugünkü gibi). Kutu ekran dışına taşmaz.
- `NewCustomerBox` bu contract'ın kapsamında DEĞİL (kendi odak mekaniği var, cihazda ölçülmüş IME yarışı dersi). Dokunulmaz; dev yalnız bu formda da aynı sorun var mı diye bakar, varsa notlara yazar.
- Otomatik odak eklenmez (FormModal doc yorumundaki IME dersi).
- `android:windowSoftInputMode="adjustResize"` değiştirilmez (bütün uygulamayı etkiler); çözüm JS tarafında.
- Piksel sabiti yok; kaydırma payı gerekiyorsa mevcut `TOUCH`/aralık token'larından.

## Tur
- `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor (825). Saf yardımcı çıkarsa testli.
- Emülatör (Perde_Tablet, yatay, release APK): **aksesuar formu** (Sipariş Özeti → + Kalem Ekle): Ad'a dokun → klavye açık; Miktar'a dokun → Miktar alanı ve etiketi görünür, yazılan rakam o alanda görünüyor; Birim Fiyat aynı; Kaydet görünür. **Kumaş formu** (Katalog → + Yeni Kumaş): Birim Fiyat aynı şekilde. **Pile formu**: Katsayı. Ekran görüntüsüyle bak. Emülatörde yazılım klavyesi görünmüyorsa (donanım klavyesi modu) `adb shell settings put secure show_ime_with_hard_keyboard 1` ile açılabilir.
- **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru; ham kontrol karakteri yazma.

## PM cihaz doğrulaması (SM-X210)
Aksesuar formunda Ad → Miktar → Birim Fiyat sırayla, her alan yazarken görünür; kumaş formunda Birim Fiyat; pile formunda Katsayı. Geçerse push, arşiv.

## Notlar (dev)
**Yaklaşım (K1, dev):** `FormModal` içinde tek mekanizma: gövde `ScrollView`e ref + `onScroll` ile geçerli kaydırma konumu; `onLayout` (klavye açılınca/kapanınca gövde yeniden ölçülür) ve `onTouchEnd` (klavye açıkken alan değiştirme: RN'de odak olayı kabarmaz, dokunma kabarır) 80 ms sonra `revealFocusedInput` çağırır. O, `TextInput.State.currentlyFocusedInput()` ile odaklı alanı bulur, `measureInWindow` ile alan ve gövdeyi ekran koordinatında ölçer, alan (üstünde `TOUCH.rowMax` etiket payı, altında `TOUCH.rowMin / 2`) görünür aralığa girene kadar `scrollTo` yapar. Çağıranlar değişmedi, otomatik odak yok, `windowSoftInputMode` dokunulmadı. `ScrollView` tipi `measureInWindow` açmıyor; çalışma anında var, `View`a dar bir cast ile çağrıldı.
**Emülatör (SM-X210 değil, Perde_Tablet 2560x1600, release APK):** kumaş formu Birim Fiyat: dokununca gövde kayıp etiket + alan klavyenin üstünde, "4567" alanda; pile formu Katsayı: kaydırma gerekmedi, görünür, "2" alanda; aksesuar formu: Ad üstte, Miktar (etiketli) ve Birim Fiyat (etiketli) odakta görünür, "12" ve "55" kendi alanlarında; Kaydet hepsinde görünür. Gözlem: aksesuar formunda klavye açıkken sonraki alanın yalnız ince bir şeridi görünüyor; usta o şeride dokunmak zorunda, ya da klavyedeki sonraki/tamam tuşu yok (`returnKeyType` eklenmedi, kapsam dışı).
**NewCustomerBox:** kodu okundu (kendi `ScrollView` + klavye yüksekliği paddingi var, odaklı alanı kaydıran bir şey yok). Üç alanlı küçük form; ayrıca test edilmedi, dokunulmadı. Aynı sorun alanlar klavyenin altında kalırsa olabilir; gerekirse PM karar verir (aynı mekanizma `FormModal`dan çıkarılıp paylaşılabilir).

### Sonuç (PM, 2026-10-12, `3a0a825`, SM-X210 release APK)
Diff tek dosya (`FormModal.tsx`), tsc temiz, jest 825/825. Tablette aksesuar formu: Ad "Toplama" görünür; Miktar'a dokununca gövde kaydı, etiketli alan klavyenin üstünde, "2" alanda; Birim Fiyat'a dokununca kaydı, "150" alanda, Kaydet görünür. Kumaş formu: Birim Fiyat kaydı, "999" alanda. Asıl hata (rakamın görünmeyen alana gitmesi) giderildi. Kayıt oluşturulmadı.
**Kalan pürüz (bloklamaz):** klavye açıkken sonraki alanın yalnız ince bir şeridi görünüyor; PM'in ilk dokunuşu şeridi ıskaladı, klavye kapandı, yazılan hiçbir alana gitmedi (güvenli). Klavyede "İleri" tuşu yok. Öneri: alanlara `returnKeyType="next"` + sonraki alana odak (ayrı küçük iş, sahibine sorulur).
Geçti; push, arşiv.
