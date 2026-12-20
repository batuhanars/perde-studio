# Web D7f — ölçü ekranı her temada açık

**Durum:** BİTTİ (2026-12-20; `f74ae98` + `5e780a6` kısayol listesinden olmayan Kaydet satırı çıktı). PM doğrulaması canlı panelde karanlık temada: üst çubuk, oda listesi, tuval başlığı, sağ panel, kısayol düğmesi + ipucu kutusu, Ürün Ekle açık; müşteri sayfası koyu kaldı; geçici "D7f Test" müşterisi + #7 silindi, tutuş kalmadı. Ek (contract dışı, kabul): `.canvas-light { color: var(--foreground) }`, `ConfirmOptions.contentClass`. Elle görülmeyen: seçenekler/rustik sheet, ürün/pencere ⋮ menüleri, diğer onaylar (kodda sınıf eklendi). İstek (sahibi: "sol sidebar sağ sidebar ve header alanı dark mod'tan etkilenmesin, varsayılan beyaz kalsın; kısayol ipucu düğmesinin ikonu dark mod'ta görünmüyor").
**Önce:** `archive/` altındaki D7 contract'ı (D7d: tuval `.canvas-light` ile her temada kâğıt).

## 1. Sorun

Panel karanlık temadayken ölçü düzenleme ekranında (`panel/src/views/records/OrderMeasureEditView.vue`, rota: Ölçüyü Düzenle) tuval açık, ama üst çubuk (`MeasureTopBar`), sol oda listesi (`MeasureRoomList`), tuval başlığı (`MeasureCanvasHeader`) ve sağ özellik paneli koyu. Beyaz ızgaranın yanında koyu paneller kötü duruyor.

Kök neden 1: açık ada yalnız tuvalde. Kök neden 2: `style.css` satır 6 `@custom-variant dark (&:is(.dark *));`, `.canvas-light` içinde de eşleşiyor. Bu yüzden ada içindeki `dark:` sınıfları (ör. button outline varyantının `dark:bg-input/30 dark:border-input`, `MeasureRoomCanvas.vue` ~641'deki kısayol düğmesi) açık token'larla çakışıyor; kısayol ipucu düğmesinin ikonu karanlıkta görünmüyor.

## 2. Kapsam

1. **`dark` varyantı açık adaya girmez.** `style.css`'teki custom variant, `.canvas-light` ve altında eşleşmeyecek biçimde değişir (ör. `&:is(.dark *):not(:is(.canvas-light, .canvas-light *))`; Tailwind v4 sözdizimini doğrula, derlenen CSS'te kontrol et). Panelin geri kalanında karanlık tema aynen çalışmalı.
2. **Tüm ölçü ekranı açık ada.** `OrderMeasureEditView.vue` kök kapsayıcısına `canvas-light` + açık zemin (`bg-background`) eklenir; böylece üst çubuk, oda listesi, tuval başlığı, sağ panel, kilit/engel/boş durum metinleri ve kayıp değişiklik şeridi her temada açık görünür. Sayfanın dışındaki uygulama kabuğu (varsa) temayı izlemeye devam eder.
3. **Ölçü ekranından açılan katmanlar da açık.** Body'e teleport edilen menü, sheet ve diyaloglar (`ProductAddSheet`, `PricingSheet`, `OptionsSheet`, `CatalogPicker`, `MeasureProductQuickMenu`, ekrandaki DropdownMenu/Popover içerikleri, onay diyalogları) ekran açıkken açık görünür: içerik bileşenlerine `canvas-light` sınıfı verilir (bileşenin `class` prop'u ile), ekranda koyu katman kalmamalı. Panelin başka sayfalarındaki aynı bileşenler etkilenmez.
4. **Kısayol ipucu düğmesi** (`MeasureRoomCanvas.vue` ~639-648): artık gereksiz kalan `dark:bg-card dark:border-border dark:hover:bg-accent` sınıfları kaldırılır; ikon her temada görünür.
5. Ada içinde kalan diğer `dark:` sınıfları (ör. `MeasureNumberInput.vue` ~85 `dark:bg-amber-950/30`) madde 1 ile etkisiz kalır; okunurluk için gereksizse temizlenebilir, davranış değişmez.

## 3. Değişmeyenler

- Renk değerleri, yerleşim, işlev. Yeni renk uydurulmaz; açık değerler `:root`/`.canvas-light` bloğundan gelir.
- `shared/`, sunucu, tablet.
- Açık temada ekran bugünküyle piksel piksel aynı görünmeli.

## 4. Doğrulama (dev)

- `cd panel && npm run build && npm run lint` temiz.
- Yalnız mock modda (`VITE_USE_MOCKS=true` komut satırında; 5173 doluysa başka port): karanlık temada ölçü ekranı → üst çubuk, oda listesi, tuval başlığı, sağ panel açık; kısayol düğmesi ikonu görünür ve ipucu kutusu açık; Ürün Ekle, fiyat penceresi, seçenekler, katalog seçici, ürün hızlı menüsü, pencere silme onayı açık. Açık temada fark yok. Panelin başka bir sayfası (Müşteriler, sipariş detayı) karanlıkta hâlâ koyu.
- Push yok. Commit: `fix: Web D7f ...`. TASK.md'de D7f dev kutusunu işaretle.

## 5. PM doğrulaması

Canlı panelde karanlık temada aynı liste + tablet etkilenmez (kod paylaşılmıyor).
