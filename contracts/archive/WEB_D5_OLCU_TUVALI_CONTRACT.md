# Web D5: Panelde ölçü tuvali (tam ekran, oda tuvali, Figma tarzı kullanım) — Contract

**Tarih:** 2026-12-19 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-19). D5a `3ea87d5` + D5b `86f968f` + D5c `936d9f7` + düzeltmeler `f0edff5` (ekran görünümünde cam boş, duvar dolgulu: tablet `WallFills` kuralı; contract'taki "cam kenarlıksız açık zemin" ifadesi PM hatasıydı) ve `748b08a` (panelde çakışan pencereler itilir; `canvasPosition` verisi değişmez). PM doğrulaması: mobile tsc temiz, jest 2834/2834; panel gerçek sunucuyla (tam ekran giriş/çıkış, oda tuvali, cam boş/duvar gölgeli, yalnız klavyeyle 25 → Tab → 140,5 → Tab → 20+5 → Tab → 250 → Tab → 252 → Enter, toplam 190,5, Kaydedildi; büyüyen pencere komşuyu itiyor). Sapma: §6/2 PDF regresyonu release APK ile yapılmadı; `document` çıktısı değişiklik öncesi alınmış 4 anlık görüntüyle bayt bayt testte korunuyor, tablette çizimli kilitli sipariş yok. Kabul edilen dev sapması: tuvalde seçim formun kutusuna odak taşımaz (satır vurgulanır), "seç + Enter" çalışsın diye. Kağıttan aktarma süresi sahibinin elle provasında ölçülecek.
**Kaynak:** 2026-12-19 beyin fırtınası (D4b doğrulaması sonrası). Önceki: `archive/WEB_D4A_OLCU_DUZELTME_CONTRACT.md` (editör, tutuş, yazma kuyruğu), `archive/WEB_D4B_YAPI_CONTRACT.md` (yapı işlemleri). Dilim 2'nin (1)–(4) adımları bitti; bu tur onun cilası.

Dev push etmez, uzağa uygulamaz. **Sunucu değişikliği yok, tablet kodu değişmez** (yalnız `shared/` ve `panel/`; tablet regresyonu gerekirse PM yapar). Kod İngilizce, arayüz Türkçe. Contract dışı bir şey gerekirse durur, PM'e döner.

---

## 0. Amaç ve sınır

Panelin ölçü düzenleyicisi (`/orders/:id/measure`) **görünüşte tablet tuvaline, kullanımda Figma'ya** benzer: odanın bütün pencereleri tek tuvalde, kaydırma ve yakınlaştırma, ölçü baloncuğuna tıklayıp fiziksel klavyeyle yerinde yazma. Sağdaki form (D4a/D4b) kalır; ikisi aynı taslağa bağlı, iki yoldan da girilir.

Gerekçe (sahibi, 2026-12-19): panel düzeltme ve **kağıttan aktarma** (tablet yok/bozuk/şarjı bitmiş) için kullanılır; seri girişte klavye + form hızlı, tuval ise perdecinin tabletten tanıdığı görüntüyü verir.

**Kapsam dışı:**
- **Pencereyi sürükleyip taşıma** (tablet tuval konumunu da değiştirir; ihtiyacı belirsiz, sonraki tur).
- Tablet tarzı sayı tuş takımı (web'de fiziksel klavye var).
- Katalog seçicide arama, kumaş "son kullanılan", "Devam Et" birleştirmesi: ayrı cila turu.
- Asset (doku/görsel) turu: ayrı; bu tur yalnız ona zemin hazırlar (§2).
- Geri al (D4a kararı).

## 1. Kararlar (sahibi onaylı, 2026-12-19)

1. **Teknoloji: SVG + `@panzoom/panzoom`.** Konva/canvas yok. Gerekçe: çizim PDF ile aynı SVG kodundan gelir; asset turunda iki çizim kodu (tablet Skia + SVG) güncellenir, üçüncüsü doğmaz. Yeni paket yalnız `@panzoom/panzoom` (panel); başka paket gerekirse dur, PM'e sor.
2. **Tam ekran ölçü modu:** ölçü düzenleyicisine girince panelin kenar çubuğu ve üst çubuğu gizlenir, ekranın tamamı düzenleyiciye kalır; çıkınca (Düzenlemeyi Bitir / geri) panel düzeni geri gelir.
3. **Oda tuvali:** sol listeden oda seçilir; ortada o odanın **bütün pencereleri** tablet tuvalindeki yerleşimiyle (`canvasPosition`, birim = `REFERENCE_WINDOW_BOX_DP` kutusu) yan yana. Pencereye tıklamak onu seçer (sağ form o pencereye geçer).
4. **Ekran görünümü:** SVG çizimine bir seçenek (ör. `variant: 'screen' | 'document'`): ekran görünümünde **cam tablet tuvalindeki gibi kenarlıksız açık zeminle** çizilir (bugünkü kenarlıklı iç dikdörtgen ürün katmanı gibi görünüyordu, sahibi 2026-12-19). `document` (PDF) çıktısı **bayt bayt aynı kalır**; testle korunur.
5. **Kullanım (Figma tarzı):**
   - Boş alanı sol tıkla sürükle → tuval kayar; Boşluk + sürükle de kaydırır.
   - **Ctrl + tekerlek** yakınlaştırır/uzaklaştırır (imleç merkezli; touchpad sıkıştırma da buraya düşer). Tekerlek tek başına dikey, Shift + tekerlek yatay kaydırır.
   - Köşede `+`, `−`, **Sığdır** (tabletteki gibi); Sığdır odanın tüm pencerelerini ekrana sığdırır. Oda değişince otomatik sığdırılır.
   - Baloncuğa (genişlik, yükseklik) **tıklama seçer**, **çift tıklama ya da Enter yerinde yazar**: baloncuğun üstünde HTML sayı kutusu açılır. Enter/odak çıkışı yazar, **Tab sonraki ölçüye** (Shift+Tab önceki) geçer, Esc vazgeçer. Giriş kuralları formla aynı: `parseNum`, virgül, "180+5", boş = `null`, geçersizde kutu hatalı kalır ve yazılmaz.
   - Sıra: pencere içinde soldan sağa parçalar, sonra sol ve sağ yükseklik; son ölçüden sonra bir sonraki pencereye geçer.
   - Seçili baloncuk/parça hem tuvalde vurgulu hem sağ formda odaklı (iki yönlü bağ, D4a'daki gibi).
   - Klavye kısayolları ekranda gizli kalmasın: tuval köşesinde küçük "Kısayollar" yardımı (?), Türkçe.
6. **Sağ form kalır** (D4a/D4b bileşenleri); dar ekranda (< 1024 px) form tuvalin altına iner, tuval yüksekliği ekranın oranıyla verilir (piksel sabiti yok, kural 7).

## 2. Ortak kod (`shared/`)

- `shared/documents/windowSketch.ts`: `variant` seçeneği (varsayılan `document`, mevcut çağrılar değişmez). Ekran görünümünde cam zemini; ayrıca etkileşim için **görünmez kimlik öznitelikleri**: her genişlik baloncuğu ve parça için `data-segment-id`, yükseklik baloncukları için `data-height="left|right"`. `document` çıktısına öznitelik **eklenmez** (PDF aynı kalsın).
- Oda yerleşimi saf fonksiyon: `roomCanvasLayout(windows, baseBoxDp) → { windowId, x, y, width, height }[]` + toplam sınır kutusu (Sığdır için). Tablet tuvalinin yerleşim hesabıyla aynı kaynaktan (`windowWidthUnits`, `canvasPosition`); tabletin kendi kodu değişmez.
- Ölçü gezinme sırası saf fonksiyon: `measureTabOrder(room) → MeasureTarget[]` (§1/5 sırası), testli.
- Testler (mobile jest): `document` çıktısının değişmediği (anlık görüntü), `screen` camı, öznitelikler, yerleşim, sekme sırası.

## 3. Panel

- `OrderMeasureEditView`: tam ekran düzen (layout seçimi ya da rota meta'sı), üst şerit: sipariş adı, kayıt durumu + Tekrar Dene, Düzenlemeyi Bitir (D4a davranışı aynen).
- Yeni tuval bileşeni (ör. `MeasureRoomCanvas.vue`): SVG'ler oda yerleşimine göre tek sahnede, `@panzoom/panzoom` ile; yerinde yazma kutusu sahnenin üstünde, yakınlaştırmayla doğru yere oturur.
- Tutuş, yazma kuyruğu, salt okunur, kilitli sipariş D4a/D4b ile aynı; salt okunurda yerinde yazma açılmaz, kaydırma/yakınlaştırma çalışır.
- Mock modda uçtan uca.

## 4. Testler / doğrulama (dev)
1. Mobile `npx tsc --noEmit` + `npx jest`; panel `npm run build` + `npm run lint`.
2. Mock modda: oda değiştir → sığdır; Ctrl+tekerlek, boş alan sürükle, Boşluk+sürükle; baloncuk çift tıkla → "180+5" → Tab → sonraki; Esc; geçersiz giriş; formdan gir → tuvalde görünür; salt okunur; dar pencere.

## 5. Alt görevler (ayrı commit)
- **D5a** shared: `variant` + öznitelikler + yerleşim + sekme sırası, testler.
- **D5b** panel: tam ekran mod, oda tuvali, kaydırma/yakınlaştırma, Sığdır.
- **D5c** panel: seçim, yerinde yazma, klavye gezinmesi, kısayol yardımı.

## 6. PM doğrulaması
1. Canlı (D2 Test #4): tam ekrana giriş/çıkış; odanın tüm pencereleri tabletteki yerleşimle; cam kenarlıksız; kağıttan aktarma provası: bir pencerenin bütün ölçüleri yalnız klavyeyle (çift tıkla/Enter + Tab) girilir, süre not edilir; tablette aynı değerler.
2. PDF regresyonu: tamamlanmış bir siparişin Müşteri Teklifi/İmalat Föyü çizimi önceki sürümle aynı (tablet kodu değişmediği için PDF tabletten; shared değişikliği tablet derlemesine girer → release APK ile PDF bir kez üretilir).
3. Sonra push.
