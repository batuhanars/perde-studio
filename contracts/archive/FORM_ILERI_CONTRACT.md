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

- **Desen:** `src/components/shared/useFieldChain.ts`, `useFieldChain(count)` -> `field(i)` döner: `ref`, `returnKeyType` (`next`/son alanda `done`), `submitBehavior` (`submit` / son alanda `blurAndSubmit`), `onSubmitEditing` (sonraki alanın `focus()`'u; sonda yok). Her `TextInput`'a `{...chain.field(i)}` yayılır; çipler zincire girmez. Kumaş 4, pile 2, aksesuar 3 alan. RN 0.81.5 `submitBehavior` destekliyor.
- **FormModal'a yeni tetik EKLENMEDİ:** programatik `focus()` sonrası K1 kaydırması emülatörde çalışıyor (gövde yeniden ölçülünce/klavye geçişinde `onLayout`); sonraki alan her geçişte görünür kaldı. Ortak yol gerekmedi.
- **Emülatör (yazılım klavyesi, dokunmayla):** kumaş Renk -> Birim Fiyat, aksesuar Ad -> Miktar -> Birim Fiyat geçişleri IME'nin eylem tuşuna dokunarak denendi: klavye açık kaldı, alan görünür, yazı o alanda; Tamam klavyeyi kapattı, form açık, kayıt oluşmadı. Pile Ad -> Katsayı ve Tamam `adb keyevent 66` ile denendi (aynı sonuç).
- **Emülatör tuzağı:** `adb shell input keyevent 66` dokunma kipinden çıkarır; sonraki `focus()` farklı klavye türüne (metin -> decimal-pad) geçerken klavyeyi göstermez (alan odakta, yazı gidiyor, klavye gizli). Gerçek dokunuşta olmaz; test için IME'nin kendi eylem tuşuna dokun.
- **iOS notu (iPad turu):** `decimal-pad`ta dönüş tuşu yok; Birim Fiyat/Katsayı/Miktar alanından ileri geçmek için `inputAccessoryView` araç çubuğu gerekir, bu turda yazılmadı.

### Sonuç (PM, 2026-10-12, `3d99b79`, SM-X210 release APK)
Ortak `useFieldChain`, diff 6 dosya; tsc temiz, jest 825/825. Tablette Samsung klavyesinin kendi eylem tuşuna dokunarak: **aksesuar** Ad "Toplama" → "İleri" → Miktar (sayı klavyesi açık kaldı, "2") → "İleri" → Birim Fiyat (form kaydı, "150" görünür, tuş "Tamam") → Tamam: klavye kapandı, form açık, kayıt oluşmadı (listede yalnız Korniş). **Pile** Ad "Deneme" → İleri → Katsayı "2" → Tamam: klavye kapandı, form açık, kayıt yok. Kumaş formu emülatörde (dev) geçti. Geçti; push, arşiv.
