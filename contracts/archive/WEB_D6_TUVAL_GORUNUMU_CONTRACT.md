# Web D6: Panel ölçü tuvali tabletle aynı görünüm — Contract

**Tarih:** 2026-12-19 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-19). D6a `85481e3` + D6b `6eb3b52` + D6c `5f78454` + düzeltmeler `4eca98b` (seçili pencere vurgusu dışa taşar, parça satırları tek satır, tuval odak çerçevesi kalktı) ve `c9bbc9f` (ürün kartı "Pencereden" ipucunda ondalık virgül). PM doğrulaması: mobile tsc temiz, jest 2840/2840, PDF anlık görüntüleri değişmedi; canlı panel (D2 Test #4) tablet ekran görüntüsüyle yan yana: üst şerit, oda listesi, ızgara, tutamaklar, zoom, tablet çizimi, vurgu, tek satırlı sağ panel; gerçek klavye 30 → Tab → 100+5 → Tab → 99 → Esc. Tablet regresyonu release APK ile: çizim, ızgara, ürün katmanları (#3 tül + jaluzi), not işareti, pencere sürükleme + geri al önceki gibi. Sapma: `windowLayoutGeometry.ts` taşınmadı (tabletin dokunma/viewport yardımcıları, panel `roomCanvasLayout` kullanıyor). D7'ye: ürün kartlarının içi eski görünümde.
**Kaynak:** 2026-12-19 sahibi: "Panel tuvali kalıyor, üstüne geliştirmeye devam; görünüm tablet tuvaliyle aynı olsun; kullanım ayrışır (tablette parmak, panelde klavye kısayolu)." Önceki: `archive/WEB_D5_OLCU_TUVALI_CONTRACT.md`. Sonraki: D7 (etkileşim: ürüne tıklama, pencere sürükleme, Katalog; ölçü ekranında AÇIK KAYDET modeli: değişiklikler Kaydet'e kadar yerelde, geri al/ileri al yerel, kaydedince geçmiş silinir; tablet değişmez; korumalar: kaydedilmemiş göstergesi + Ctrl+S, çıkışta sor, tarayıcı yedeği, tutuş düşerse taslak kaybolmaz; sahibi onayı 2026-12-19; bu tur bitince yazılır).

Dev push etmez, uzağa uygulamaz. Sunucu değişikliği yok. Kod İngilizce, arayüz Türkçe. Contract dışı bir şey gerekirse durur, PM'e döner.

---

## 0. Amaç

Panelin ölçü ekranı (`/orders/:id/measure`) **görünüşte tablet ölçü ekranının aynısı** olur. Referans: emülatördeki tablet ölçü ekranı (PM'in 2026-12-19 ekran görüntüsü; dev tableti `mobile/src/screens/measurement/` kodundan okur). Sayılar, oranlar, renkler tablet kodundaki sabitlerden alınır, göz kararı değer çıkarılmaz (CLAUDE.md kural 8). Piksel sabitli yerleşim yok (kural 7).

**Kapsam dışı (D7):** ürün katmanına tıklama menüsü, pencere sürükleme, geri al/yinele, Katalog düğmesi. D6'da bu düğmeler **konmaz** (boş, işlevsiz düğme yok).

## 1. Ekran parçaları (tablet → panel)

1. **Üst şerit (tablet `TopBar`):** sol başta **geri oku** (sipariş sayfasına döner; tutuş varsa bırakır, kaydedilmemiş yazma varsa önce kuyruğu bekler — D4a "Düzenlemeyi Bitir" yolu), müşteri adı büyük, altında "Sipariş #N · durum · oda adı"; sağda **"N ölçü eksik" hapı** (tablet `MissingPill` görünümü), en sağda birincil düğme **"Düzenlemeyi Bitir"** (tabletteki "Siparişi Tamamla"nın yeri; panelin anlamı D4a'daki gibi kalır). Kayıt durumu (Kaydedildi / Kaydedilemedi + Tekrar Dene) bu şeritte kalır. Salt okunurda (tutuş yok) geri oku her zaman çalışır.
2. **Sol panel = yalnız odalar (tablet `RoomList`/`RoomRow`):** başlık "ODALAR · N", oda kartları (ad + "N pencere" + ⋮ Adını Değiştir / Odayı Sil), seçili kart koyu; altta kesik çizgili "+ Oda Ekle". **Pencere listesi kalkar** (sahibi kararı: tablette de yok); pencere tuvalde seçilir.
3. **Paneller daraltılabilir (tablet `PanelHandle`):** sol ve sağ panelin tuvale bakan kenarında ‹ › tutamakları; daraltınca tuval genişler, Sığdır yeni alana göre çalışır.
4. **Tuval başlığı (tablet `CanvasHeader`):** "+ Pencere Ekle" birincil düğme, sağda "Ölçüler cm". (Geri al/yinele ve Katalog D7'de.)
5. **Kareli zemin (tablet `CanvasGrid`):** ince/kalın çizgi aralıkları ve renkleri tablet sabitlerinden (`MINOR_INTERVAL`, `MAJOR_INTERVAL`, `SKIA_COLORS`); yakınlaştırma/kaydırmayla birlikte hareket eder. Saf hesap `computeGridLinePositions` shared'a taşınır (§2).
6. **Pencere çizimi tabletin çizimi:** parça başına küçük ölçü baloncuğu ve üstünde D/C harfi, üstte toplam parantez içinde "(190,5)", yükseklikler yanlarda baloncuk, cam boş duvar dolgulu, ürün katmanları ve etiketleri tabletteki gibi; seçili pencere tabletteki açık mavi zemin + çerçeveyle vurgulanır. **PDF çizimi (`windowSketchSvg` `document`) değişmez.**
7. **Tuvalde not işaretleri (tablet `NoteMarker`):** notu olan parça/pencerede "!" dairesi; tıklayınca sağ panelde o not açılır.
8. **Yakınlaştırma düğmeleri (tablet `ZoomControls`):** sağ altta dikey + / − / SIĞDIR.
9. **Boş durumlar (tablet `EmptyCanvasState`):** oda yoksa tuval ortasında "Oda Ekle", odada pencere yoksa "Pencere Ekle". Bugünkü "Soldan bir pencere seçin" metni kalkar; oda seçilince ilk pencere seçili gelir.
10. **Sağ panel (tablet `PropertiesPanel`):** başlık "Pencere N" + ⋮ + kırmızı sil; katlanabilir bölümler "GENİŞLİK PARÇALARI · N · K eksik" (+ Duvar / + Cam kesik çizgili, Toplam satırı, parça satırları: ↑ ↓, tür, değer, ⋮ Not / Türü Değiştir, −), yükseklikler, "ÜRÜNLER · N" + "+ Ürün Ekle", pencere notu. Satırdaki değer panelde **klavyeyle yazılır** (D5 yerinde yazma kuralları: `parseNum`, "180+5", boş = null, Tab). Mevcut D4b işlevleri ve onay pencereleri aynen kalır; yalnız görünüm tablete uyar.

## 2. Ortak kod (`shared/`)

- Tabletin **saf** çizim geometrisi shared'a taşınır: `windowLayoutGeometry.ts`, `windowOutlineGeometry.ts`, `canvasGridGeometry.ts`, `noteMarkerGeometry.ts` (Skia/RN import etmeyenler; hangilerinin taşınacağına dev karar verir, kural: saf olan taşınır, render eden taşınmaz). Tablet bunları shared'dan import eder; **tablet davranışı değişmez**, mevcut testleri taşınır ve geçer.
- Panel için tablet geometrisinden SVG üreten **ekran çizimi** (ör. `shared/drawing/windowScreenSvg.ts` ya da panel bileşeni; dev seçer, gerekçe raporda). D5'in `variant: 'screen'` dalı bunun yerine geçiyorsa kaldırılır; `document` çıktısının anlık görüntü testleri bayt bayt geçmeye devam eder.
- Etkileşim kimlikleri (`data-segment-id`, `data-height`, not işareti, pencere kimliği) yeni çizimde de bulunur; D5 yerinde yazma, Tab sırası, yerleşim ve itme (`roomCanvasLayout`) bozulmaz.

## 3. Korunanlar
Tutuş, yazma kuyruğu, salt okunur, kilitli sipariş (D4a/D4b); D5 kısayolları (Ctrl+tekerlek, boşluk sürükle, çift tık/Enter, Tab, Esc, Kısayollar yardımı); mock mod.

## 4. Testler / doğrulama (dev)
1. Mobile `npx tsc --noEmit` + `npx jest` (taşınan geometri testleri dahil, tablet testleri değişmeden geçer); panel `npm run build` + `npm run lint`.
2. Mock modda tablet ekran görüntüsüyle yan yana karşılaştırma (rapora panel ekran görüntüsü yolu).

## 5. Alt görevler (ayrı commit)
- **D6a** shared: geometri taşıma + ekran çizimi + ızgara hesabı, testler; tablet import değişikliği.
- **D6b** panel: üst şerit + geri oku + eksik hapı, sol oda listesi, tutamaklar, tuval başlığı, ızgara, zoom düğmeleri, boş durumlar.
- **D6c** panel: yeni çizim tuvalde (seçim vurgusu, not işaretleri), sağ panel tablet görünümü.

## 6. PM doğrulaması
1. Emülatör tablet ekranı ile canlı panel aynı sipariş (D2 Test #4) yan yana: yerleşim, çizim, renkler, başlıklar.
2. Tablet regresyonu (geometri taşındığı için release APK): ölçü ekranı çizimi, ızgara, not işareti, sürükleme önceki gibi.
3. PDF çizimi değişmedi (anlık görüntü testleri).
4. Sonra push.
