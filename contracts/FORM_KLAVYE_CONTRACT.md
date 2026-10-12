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
