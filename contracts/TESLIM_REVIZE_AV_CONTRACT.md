# Teslim Revize AV: Dar Kutuda Ölçü Etiketi + Fiyatı Hepsine Uygula — Contract

**Tarih:** 2026-11-22 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AU bitti (1.0.16). **Migration yok. Paket yok.** Kod `mobile/` altında.

İki alt görev, her biri ayrı commit (`Teslim AV1: ...`, `Teslim AV2: ...`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdeci (sahibi aktardı, 2026-11-22, fotoğraflı). Sahibi onayı aynı gün.

## AV1 — Dar mekanik kutuda ölçü düşmesin

### Sorun
Bir pencerede çok plise yan yana olunca kutular daralıyor. Etiketlerin çoğu dikey `PLİSE · 46 × 81,5` yazıyor, ama aralarından biri yalnız `PLİSE` (yatay, ölçüsüz) gösteriyor. Ölçü metni birkaç harf uzun olan ya da kutusu biraz kısa olan kutu, eşiğin altında kalıp ölçüsünü kaybediyor.

Kök neden (PM): `productCanvasLabel` (`src/drawing/productLayerGeometry.ts`) kutuda sırayla şunları deniyor: (1) tek satır yatay, (2) iki satır yatay, (PDF: küçültülmüş iki satır), (3) tek satır dikey. Hiçbiri olmazsa (4) **yalnız ad**. Tek satır dikey kutu yüksekliğine sığmayınca ölçü hemen düşüyor; arada **iki satır dikey** adımı yok.

### Karar — KİLİTLİ
1. Kutu (`shape === 'box'`) için (3) ile (4) arasına yeni adım eklenir: **iki satır dikey**. Ad bir satır, ölçü ikinci satır; ikisi birlikte −90° döner (aşağıdan yukarı okunur, mevcut dikey yönle aynı). Şartlar:
   - `2 × LABEL_HEIGHT_DP <= placement.width` (iki satırın kalınlığı kutu genişliğine sığar),
   - `labelLength(widest) <= placement.height` (uzun satır kutu yüksekliğine sığar).
2. PDF'te küçültülmüş ölçü (`shrunkMeasureScale`) verildiyse, iki satır dikey normal boyda sığmazsa aynı şartlarla küçültülmüş ölçüyle denenir (yatay adımdaki U3 deseniyle aynı). Tuval küçültme vermez.
3. Yalnız ad (4), ancak bunlar da sığmazsa kalır. Adın kendisi dikey/yatay/gizli kararı bugünkü gibi.
4. Sıra değişmez: iki satır dikey, tek satır dikeyden **sonra** gelir (tek satır sığıyorsa bugünkü görünüm aynen kalır, regresyon yok).
5. Panel (tül, fon, güneşlik) etiketi bu turda **değişmez**.

### Uygulama
6. `CanvasLabel`e yön bilgisi eklenir (ör. `vertical?: true`). İki satır dikeyde yön, render tarafında `labelOrientation(text, ...)` ile **yeniden hesaplanmaz**, karardan okunur (tek karar yeri kuralı, T4). Tek satır dikey bugünkü gibi kalabilir ya da aynı alana taşınabilir; davranış değişmemeli.
7. Tuval: `ProductLayerLabels.tsx` dikey dalı iki satırı (ad + ölçü, `LabelContent`'in stacked görünümü) kutunun ortasında −90° döndürerek çizer. Kap genişliği kutu yüksekliği, kap yüksekliği `2 × LABEL_HEIGHT_DP`. Zemin (`backdrop`) bugünkü gibi.
8. PDF: `src/documents/sketchLayersSvg.ts` aynı kararı aynı biçimde çizer (döndürülmüş iki `text` satırı).
9. Not işareti (`productNoteMarkerCenter`) ve `labelRect` gibi etiket kutusunu kullanan yerler yeni yöne göre doğru kutuyu verir; dev kontrol eder, değişen varsa rapora yazar.
10. Testler (`productLayerGeometry.test.ts`): eski kodda yalnız ada düşen bir kutu ölçüsü (sabitlerden türet: tek satır dikey sığmaz, iki satır dikey sığar) artık `stacked` + dikey döner; tek satır dikey sığan kutu aynen tek satır dikey kalır; iki satır dikey de sığmayan çok dar kutu yalnız ad döner; PDF küçültmeli dikey. SVG çıktısında iki satır dikey için iki `text` ve dönüş var (mevcut SVG test desenine göre).

## AV2 — Fiyat penceresinde "Hepsine Uygula"

### Sorun
Bir pencerede aynı tipten birden çok perde varsa (5 plise, 2 fon …) ve hepsine aynı katalog kaydı (marka, model, tür, fiyat) girilecekse perdeci fiyat penceresini her perde için tek tek açıp aynı seçimleri yapıyor.

### Karar — KİLİTLİ
1. **Yer:** ölçü ekranındaki fiyat penceresi (`PricingModal`). Alt kısımda, `Tamam`'ın yanında ya da üstünde tek bir **`Hepsine Uygula`** düğmesi, altında/yanında açıklama: **`Bu penceredeki N <Ürün adı> daha`** (ör. `Bu penceredeki 4 Plise daha`). Ürün adı mevcut tip etiketi fonksiyonundan, Türkçe ek kullanmayan bu kalıpla (ek uydurulmaz).
2. **Kapsam: yalnız açık pencerenin (Window) perdeleri.** Diğer pencereler, odalar ve siparişler etkilenmez.
3. **Hedef perdeler (eş):** aynı penceredeki, kaynak dışındaki, kaynakla **aynı `type`** taşıyan perdeler. **İstisna, tül stor:** bölmeler kendi bölmesiyle eşleşir (`pairPart` aynı: tül bölmesi yalnız tül bölmelerine, stor bölmesi yalnız stor bölmelerine). Çiftli plisenin üst/alt bölmeleri ve tek pliseler birbirinin eşidir (hepsi plise). Sağ, sol ve orta fonlar birbirinin eşidir.
4. **Görünme şartı:** en az bir eş var, VE kaynakta katalog kaydı seçili ya da birim fiyat dolu, VE sipariş kilitli değil (`useReadOnly` → düğme yok). Eş yoksa düğme hiç görünmez.
5. **Kopyalanan (yalnız fiyat penceresinin içeriği):** katalog kaydı (`fabricId`), birim fiyat (kaynaktaki **güncel** değer, elle düzeltildiyse düzeltilmiş hâli), birim (`unit`, rustikte de), tür (`variantId`, yalnız tür seçicisi olan tiplerde), pile türü (`pleatTypeId`, yalnız tül/fon/güneşlik).
6. **Kopyalanmayan:** miktar ve elle/otomatik durumu (her perde kendi ölçüsünden hesaplanır; birim değişirse `pricingForFabric`'teki kural: miktar boşalır, yeniden önerilir), ölçüler, not, seçenekler (renk, plise türü `options.kind`, zincir yönü …), ek kalemler (motor, manuel, süs; **tür farkı kalemi hariç**, aşağıya bak), siparişe dahil anahtarı, ürün durumu, rustik bağlantıları.
7. **Tür farkı kalemi:** tür kopyalanınca hedefin tür farkı kalemi mevcut kuralla (`withVariantSelected` / `syncVariantAddon`) kurulur. Elle kopyalanmaz; tür seçmekle aynı sonuç.
8. **Dolu olanların üzerine yazar.** Hedefte farklı kayıt/fiyat olsa da kaynağınki yazılır.
9. **Bir kerelik kopya, bağ yok.** Sonradan kaynağı ya da hedefi değiştirmek diğerlerini etkilemez. Veri modeline alan eklenmez.
10. **Tek mutate:** bütün hedefler tek store yazımında güncellenir (tek geri alma adımı, tek kalıcı yazım farkı). Sonunda `recomputeWindowQuantities`. `markFabricUsed` kayıt varsa bir kez.
11. **Geri bildirim:** düğmeye basınca düğmenin yerinde kısa metin: **`N <Ürün adı> güncellendi`**; kaynakta bir şey değişince (ya da pencere yeniden açılınca) düğme geri gelir. Onay penceresi yok (sayı düğmede zaten yazılı).

### Uygulama
12. Saf domain fonksiyonu (ör. `domain/pricing.ts` ya da yeni dosya, mevcut düzene göre):
    - `pricingPeers(win, layerId): ProductLayer[]` → madde 3'ün eş kuralı.
    - Kaynak pricing'i hedefe uygulayan saf fonksiyon: mevcut `pricingForFabric` mantığını (birim değişimi, rustik birimi) ve `withVariantSelected`'ı **yeniden kullanır**, kopya kural yazılmaz. Arşivli kayıt/tür kaynakta seçiliyse (kaynağa önceden seçilmiş, sonra arşivlenmiş) yine kaynaktaki değer kopyalanır mı, yoksa atlanır mı: **kopyalanır** (kaynak satırın bugünkü durumu çoğaltılır; yeni seçim değil).
13. Store: `applyPricingToPeers(windowId, layerId)` (`store/measurement/productActions.ts`, `types.ts`'e eklenir). Kilitli siparişte hiçbir şey yazmaz (mevcut kilit koruması deseni). Dönüş: güncellenen perde sayısı (UI metni için) ya da UI sayıyı `pricingPeers`ten alır; dev mevcut desene göre seçer.
14. UI: `PricingModal.tsx`. Düğme stili mevcut ikincil düğmelerden; dokunma hedefi `TOUCH`, sabit piksel yok (kural 7).
15. Testler:
    - `pricingPeers`: 5 plise (biri çiftli üst/alt) → kaynak hariç hepsi; plise + jaluzi karışık → yalnız pliseler; tül stor tül bölmesi yalnız tül bölmelerini görür; sağ+sol fon eş; başka penceredeki plise yok.
    - Uygulama: kayıt + fiyat + tür + pile kopyalanır; miktar/not/seçenekler/manuel ek kalemler/dahil anahtarı aynen; dolu hedef ezilir; elle düzeltilmiş kaynak fiyatı kopyalanır; birim değişen hedefte miktar yeniden önerilir; tür farkı kalemi hedefte kurulur; rustikte birim kopyalanır.
    - Store: tek mutate (tek geri alma), kilitliyken değişiklik yok, diğer pencere değişmez.
    - Render: eş yokken düğme yok; kilitliyken yok; kayıt da fiyat da boşken yok; basınca metin.

## Kabul (PM emülatörde, release APK, 1.0.16 üstüne yükseltme)
- AV1: Bir pencerede 6+ plise, ölçüler fotoğraftakine yakın (46 × 81,5; 47,5 × 81,5; 49,5 × 83,5; 51 × 83,5 …): **hepsinde** ölçü görünür, hiçbiri yalnız `PLİSE` değil. Daha az pliseli eski siparişlerde etiketler aynı. İmalat föyü / teklif PDF'inde aynı pencere de ölçülü.
- AV2: 5 plisenin birinde Tac Gold V2 seç, fiyatı elle düzelt → `Hepsine Uygula · Bu penceredeki 4 Plise daha` → 4'ü aynı kayıt ve fiyatla, miktarlar kendi ölçülerinden. Başka penceredeki plise değişmedi. Fon çiftinde pile ile birlikte kopyalandı. Tül storun tül bölmesindeki kayıt stor bölmelerine gitmedi. Kilitli siparişte düğme yok. Kapat/aç sonrası değerler duruyor.

## Rapor
Her commit hash, değişen dosyalar, test sayısı (önce → sonra), yeniden kullanılan fonksiyonlar, AV1'de eski kodun yalnız ada düştüğü örnek ölçü (dp), contract dışı gözlem.
