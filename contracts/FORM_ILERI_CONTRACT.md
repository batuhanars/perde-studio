# Form "İleri" Tuşu — Contract

**Tarih:** 2026-10-12 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** `archive/FORM_KLAVYE_CONTRACT.md` sonuç pürüzü: klavye açıkken sonraki alanın yalnız ince şeridi görünüyor, dokunmak zor (PM tablette ıskaladı). Sahibi: önce İleri tuşu yapılsın.

## Karar: KİLİTLİ
**İ1. Klavyedeki dönüş tuşu sonraki alana geçer.** `FormModal` kullanan üç formda metin/sayı alanları sırayla:
- `FabricFormBox`: Marka → Model → Renk → Birim Fiyat (Birim çipleri atlanır; çip seçimi dokunmayla)
- `PleatTypeFormBox`: Ad → Katsayı
- `AccessoryFormBox`: Ad → Miktar → Birim Fiyat
Son alan dışındakiler `returnKeyType="next"`; dönüş tuşu sonraki alana odaklanır, klavye kapanmaz (`submitBehavior="submit"` ya da sürüme göre `blurOnSubmit={false}`). Son alan `returnKeyType="done"`: klavyeyi kapatır, **kaydetmez** (Kaydet düğmesi ayrı, yanlışlıkla kayıt olmasın).
- Odaklanan alanın görünür kaydırılması K1 mekanizmasıyla (`FormModal`) zaten oluyor; yeni kaydırma kodu yazılmaz. Programatik `focus()` sonrası K1'in kaydırması tetiklenmiyorsa (K1 `onTouchEnd`/`onLayout` ile çalışıyor) `FormModal`'a sonraki odakta da çalışacak ortak bir yol eklenir (ör. alanların `onFocus`'unu FormModal'ın sağladığı bir callback'e bağlamak); tek yerde, kopya yok.
- Mekanizma ortak olsun: üç formda aynı desen (ör. küçük bir `useFieldChain`/ref dizisi yardımcısı ya da FormModal'ın sağladığı alan sarmalayıcısı). Dev kalıbı seçer, notlara yazar.
- Otomatik odak (form açılınca ilk alana) EKLENMEZ (FormModal IME dersi).
- iOS'ta `decimal-pad` klavyesinde dönüş tuşu yok; bu turda iOS için ek araç çubuğu yazılmaz, notlara yazılır (iPad turunda ele alınır).
- `NewCustomerBox` kapsam dışı.

## Tur
- `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor (825). Saf yardımcı çıkarsa testli.
- Emülatör (Perde_Tablet, yatay, release APK; yazılım klavyesi için `adb shell settings put secure show_ime_with_hard_keyboard 1`): aksesuar formunda Ad'a dokun → yaz → dönüş tuşu (`adb shell input keyevent 66`) → Miktar odakta ve görünür → yaz → dönüş → Birim Fiyat odakta ve görünür → yaz → dönüş → klavye kapanır, form açık, kayıt oluşmadı. Kumaş formunda Marka → … → Birim Fiyat aynı; pile formunda Ad → Katsayı. Ekran görüntüsüyle bak. Kayıt oluşturma.
- **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru; ham kontrol karakteri yazma.

## PM cihaz doğrulaması (SM-X210)
Samsung klavyesinde İleri tuşu görünüyor ve sonraki alana geçiyor; son alanda Tamam klavyeyi kapatıyor, kaydetmiyor. Üç form. Geçerse push, arşiv.

## Notlar (dev)
