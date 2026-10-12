# Siparişi Kilitle (F1-8) — Contract

**Tarih:** 2026-10-12 · **PM:** Opus · **Dev:** Sonnet
**Kaynaklar:** isterler §3 F1-8 ("Tamamlanan sipariş kilitlenir, düzenleme için açıkça kilit açılır. Belge üretimi kilitli sipariş üzerinden."), §5 `siparis (… durum, kilitli)`, tasarım `design/perde-siparis-ekranlari.pdf` s.5 (Sipariş Özeti, "Siparişi Kilitle") ve s.6 "Kilitlenmiş Sipariş" (yeşil şerit "Sipariş tamamlandı · 12.07.2026 · düzenlemek için aç", sağ üst "Düzenlemek için aç", kartta "Siparişi Düzenlemeye Aç"), tasarım promptu madde 5 ("Sipariş nasıl Tamamlandı oluyor? Akış boşluğu"). Render: `%USERPROFILE%\AppData\Local\Temp\pdfr\out\p5.png`, `p6.png`.

**Sahibi kararları (2026-10-12):** eksik ölçü / fiyatı eksik satır varken **uyarılır, yine de kilitlenebilir** · kilitliyken **alınan kapora ve teslim tarihi değiştirilebilir**, gerisi kilitli · kilit açarken **onay sorulur**.

İki tur: **L1** veri + store koruması (UI yok) → **L2** ekran. Her turda `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor · emülatörde denendi. **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru; ham kontrol karakteri yazma.

---

## 1. Bu iş ne, ne değil
**Var:** kilitle / kilidi aç, kilitliyken salt okunur ölçü ekranı ve özet, durum rozeti "Tamamlandı", kilit tarihi.
**Yok:** PDF / Teklif / İmalat Föyü / Sözleşme (F1-9, Faz 3) · ödeme geçmişi · kilit geçmişi/denetim kaydı · kilitli siparişi arşivleme kısıtı (arşiv bugünkü gibi).

## 2. Kararlar: KİLİTLİ

**L-a. Veri:** `orders.locked_at TEXT` (null = açık; dolu = kilitli, değer kilitlendiği an ISO). `OrderStatus` (`draft` | `measuring`) **değişmez**; "Tamamlandı" görüntüsü `lockedAt !== null`'dan türer. Kilit açılınca `locked_at = NULL`; yeniden kilitlenince yeni an yazılır.

**L-b. Kilitliyken izin verilenler:** yalnız `setOrderDeposit` ve `setDeliveryDate`. **Engellenenler (store'da no-op):** oda / pencere / genişlik parçası / yükseklik / ürün katmanı ekleme-silme-değiştirme, fiyat (kumaş, pile, miktar, birim fiyat, önerilene dön), notlar, oda adı, iskonto, aksesuar ekle/düzenle/sil, geri al / ileri al. Koruma **store eylemlerinde tek yerde** (ör. siparişin kilitli olup olmadığını soran tek yardımcı + eylem başında erken dönüş ya da ortak sarmalayıcı); UI'nın düğmeleri gizlemesi ek güvencedir, asıl koruma store'dadır. Kilitli siparişte engellenen eylem hiçbir şey yazmaz, geçmişe adım eklemez.
- Katalog ve ayar değişiklikleri kilitli siparişi zaten değiştirmiyor (F4, D2); ek iş yok.
- Arşivleme kilitliyken de serbest (bugünkü gibi).

**L-c. Kilitleme akışı (özet ekranı):** tutar kartının altında **"Siparişi Kilitle"** (birincil). Eksik ölçü ya da fiyatı eksik satır varsa onay: başlık "Sipariş eksiklerle kilitlensin mi?", metin şeritteki metnin aynısı ("2 ölçü eksik · 1 satırın fiyatı eksik"), düğmeler "Vazgeç" / "Yine de Kilitle". Eksik yoksa onaysız kilitler. Mevcut onay deseni (`Alert`, katalog kaldırma gibi).

**L-d. Kilit açma:** onaylı. Başlık "Sipariş düzenlemeye açılsın mı?", metin "Kilit kalkar; ölçüler ve fiyatlar yeniden değiştirilebilir.", düğmeler "Vazgeç" / "Düzenlemeye Aç". Eylem iki yerden: özet kartında "Siparişi Düzenlemeye Aç" (ikincil stil, "Siparişi Kilitle"nin yerinde) ve şeritteki "Düzenlemek için aç" düğmesi (özet ve ölçü ekranında). İkisi aynı fonksiyonu çağırır.

**L-e. Kilitliyken görünüm:**
- **Özet:** turuncu eksik şeridi yerine yeşil şerit: onay işareti + "Sipariş tamamlandı · GG.AA.YYYY" + sağda "Düzenlemek için aç". İskonto satırı ve aksesuar ⋮ / "+ Kalem Ekle" dokunulamaz (iskonto değeri görünür, düzenleme açılmaz; "+ Kalem Ekle" gizli; kalem satırında ⋮ yok). Kapora ve teslim tarihi düzenlenebilir kalır.
- **Ölçü ekranı:** aynı yeşil şerit üstte. Tuval ve panel **salt okunur**: ölçü kutularına dokunmak tuş takımını açmaz, "+ Pencere Ekle", "+ Oda Ekle", "+ Perde Ekle", "+ Duvar/+ Cam", ⋮ menüleri, sil düğmeleri, geri al/ileri al gizli ya da pasif; "Kumaş ve fiyat" penceresi açılmaz (ya da salt okunur açılır; dev hangisi daha az kod ise onu seçer, notlara yazar). Oda seçmek, pencere seçmek, Sığdır/yakınlaştırma serbest (bakmak serbest).
- **Üst çubuk düğmesi:** kilitliyken "Siparişi Tamamla" yerine **"Sipariş Özeti"** (aynı yere gider).
- **Durum rozeti** (müşteri detayındaki sipariş tablosu, `OrderStatusBadge`): kilitliyse "Tamamlandı". Rengi: tasarımda (s.2 müşteri detayı ya da s.6) "Tamamlandı" rozeti varsa onun değeri; yoksa mevcut başarı/yeşil token'ı (`primary` ailesi); yeni renk uydurulmaz, dev seçtiğini notlara yazar.
- Yeşil şeridin renkleri tasarım s.6'dan, mevcut token'larla.

**L-f. Kopya kod yok:** "siparişin eksik metni" (şerit) ve onay metni aynı saf fonksiyondan (`orderWarningText` mevcut). Kilit/aç eylemleri tek yerde.

## 3. Şema: migration v5
`ALTER TABLE orders ADD COLUMN locked_at TEXT;` Var olan siparişler `NULL` (açık). `rows.ts` / `loadAll` / persister diff / yedek: yeni kolon. v4 yedeği v5'e geri yüklenir (kilit NULL).

## 4. Domain ve store
- `Order.lockedAt: string | null`. Saf: `isOrderLocked(order)`, `lockedLabel(order)` → "Sipariş tamamlandı · GG.AA.YYYY" (`formatOrderDate`).
- Store: `lockOrder(orderId, now)`, `unlockOrder(orderId)`; L-b koruması.

## 5. Testler (zorunlu)
1. Migration v4 → v5 (ve v1 → v5 zinciri): siparişler, ölçüler, fiyatlar, iskonto/kapora/aksesuar yerinde; `locked_at` NULL.
2. Yedek round-trip: kilitli sipariş kilitli geri gelir; v4 yedeği v5'e açık geri gelir.
3. Kilitliyken L-b'deki engellenen eylemlerin her biri (en az: genişlik parçası değer, ürün ekle, kumaş seç, miktar elle, iskonto, aksesuar ekle, oda ekle, geri al) state'i değiştirmez ve kalıcı yazım üretmez; `setOrderDeposit` ve `setDeliveryDate` çalışır.
4. Kilit aç → aynı eylemler yeniden çalışır. Yeniden kilitle → yeni `lockedAt`.
5. `lockedLabel` biçimi; rozet metni "Tamamlandı" kilitliyken, değilse bugünkü.

## 6. Turlar

### Tur L1: Veri + store koruması (UI yok)
§3 · §4 · §5 testleri 1–5. Emülatör: v4 verili uygulama v5'e açılır, veri yerinde.

### Tur L2: Ekran
L-c, L-d, L-e. Emülatör: Test #1 özetinde Siparişi Kilitle → (eksik var) onay → Yine de Kilitle → yeşil şerit + tarih, iskonto ve aksesuar kilitli, kapora ve teslim tarihi değişiyor; ölçü ekranında şerit, kutulara dokunmak tuş takımı açmıyor, ekleme düğmeleri yok, üst düğme "Sipariş Özeti"; müşteri detayında rozet "Tamamlandı"; kapat-aç sonrası kilitli; Düzenlemek için aç → onay → açılır, düzenleme geri gelir.

## 7. PM cihaz doğrulaması (L2 sonrası, SM-X210, release APK)
1. Kaldırmadan kurulum; veriler yerinde, hiçbir sipariş kilitli değil.
2. Fiyat Test #6: Kilitle → eksik onayı metni şeritle aynı → Yine de Kilitle → yeşil şerit "Sipariş tamamlandı · 12.10.2026".
3. Kilitliyken: iskonto açılmıyor, + Kalem Ekle yok; kapora 3.000 → 4.000 değişiyor, KALAN güncelleniyor; teslim tarihi değişiyor.
4. Ölçü ekranı salt okunur (kutu, + düğmeleri, ⋮, Kumaş ve fiyat); üst düğme "Sipariş Özeti"; bakmak/oda seçmek serbest.
5. Müşteri detayında rozet "Tamamlandı". Kapat-aç → kilitli. Yedek → kaldır-kur → geri yükle → kilitli geri gelir.
6. Düzenlemek için aç → onay → açıldı; iskonto ve ölçü yeniden düzenlenebiliyor; rozet eski hâline döndü.

Sonuç bu bölüme yazılır; geçerse push, contract arşive.

## 8. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

### L1 notları (dev, 2026-10-12)

**Koruma tek yerde değil, üç dar noktada; hepsi `roomTree.ts`teki tek soru `isOrderIdLocked` / `isSelectedOrderLocked`'a bakar (ikisi de `isOrderLocked` domain fonksiyonundan türer):**
1. `measurementStore.ts` `mutate()` başı: oda içi HER eylem (pencere, parça, yükseklik, ürün katmanı, kumaş/pile/miktar/birim fiyat/önerilene dön, not, ekle/sil) buradan geçer; kilitli siparişte `{}` döner, `orders` referansı ve geçmiş değişmez.
2. `orderActions.ts` `patchOrder(orderId, change, allowLocked = false)`: sipariş düzeyi eylemler. Yalnız `setOrderDeposit`, `setDeliveryDate`, `lockOrder`, `unlockOrder` `allowLocked = true` verir. `addOrderItem` ayrıca id üretmeden önce `null` döner.
3. Ham `set` kullanan oda/geçmiş eylemleri kendi başında sorar: `addRoom` (null döner), `removeRoom`, `renameRoom`, `beginEditingRoomName` (ad düzenleme hiç açılmaz; `commitEditingRoomName` zaten `renameRoom`dan geçer), `undo`/`redo` (`stepHistory` başı).

**Engellenenler:** `addWindow`, `removeWindow`, `moveWindow`, `setWindowHeight`, `setSegmentWidth`, `addSegment`, `setSegmentKind`, `removeSegment`, `moveSegmentUp/Down`, `addTul`, `addFon`, `toggleRustik`, `addMechanical`, `addMechanicalToEmptyGlasses`, `setLayerFabric`, `setLayerPleat`, `setLayerQuantity`, `resetLayerQuantity`, `setLayerUnitPrice`, kaldırma eylemleri, `setNote`, `addRoom`, `removeRoom`, `renameRoom`, `beginEditingRoomName`, `setOrderDiscount`, `addOrderItem`, `updateOrderItem`, `removeOrderItem`, `undo`, `redo`. **İzin verilen:** `setOrderDeposit`, `setDeliveryDate` (+ `lockOrder`/`unlockOrder`, `archiveOrders`, `createOrder`).

**`set(` taraması (`src/store`):** `measurementStore.ts` (`mutate`: korumalı), `orderActions` (`patchOrder` korumalı; `createOrder`/`selectOrder`/`archiveOrders`/`hydrateOrders` yeni sipariş, seçim, arşiv, yükleme: bilerek serbest), `roomActions` (yukarıdaki dört korumalı; `selectRoom`, `setEditingRoomDraft`, `commitEditingRoomName` seçim/UI durumu: serbest), `windowActions` (`selectWindow` seçim: serbest, gerisi `mutate`), `productActions` (`openNote`/`closeNote` UI durumu: serbest; gerisi `mutate`), `historyActions` (korumalı). `catalogStore`, `customerStore`, `backupStore`, `archiveCustomer` siparişi değiştirmez (katalog/müşteri/yedek zamanı; müşteri arşivi `archiveOrders` yoluyla, kilitten bağımsız serbest). Eksik eylem yok.

**Notlar / sorular:**
- `openNote` kilitliyken açılabilir (yalnız UI taslağı); `setNote` yazımı engelli. L2'de ölçü ekranında not düğmesi salt okunur olmalı ya da açılmamalı, L2 kararı.
- Kilitli sipariş seçili iken `beginEditingRoomName` no-op olduğu için L2'de oda adı uzun basma/düzenleme kendiliğinden kapanır; ek UI işi gerekmez ama gizlemek yine de iyi.
- Test 5'in "rozet metni" yarısı L2'ye kaldı: `OrderStatusBadge` kilidi bu turda görmüyor (UI yok, contract L1 kapsamı). `lockedLabel` testi yazıldı.
- `restoreFromFile` adayın güncel şemaya `inspectBackup` ile migrate edilmiş olmasını varsayıyor (mevcut tasarım, gerçek akışta hep önce inspect); v4 yedeği testi bunu izliyor.
- Test sayısı 825 -> 867 (migrationV5, orderLockPersistence, orderLock + mevcut test fixture'larına `lockedAt`).

### L1 sonucu (PM denetimi, 2026-10-12, `584b1a8`)
tsc temiz, jest 867/867 (+42). Binary yok. Koruma tek soru (`isOrderIdLocked` / `isSelectedOrderLocked`) üç noktada: `mutate()` başı, `patchOrder(…, allowLocked)`, ham `set` kullanan oda eylemleri ve `stepHistory`. 21 engellenen eylem testli; kapora ve teslim tarihi serbest. Emülatör (dev): v4 → v5 açıldı, Test #1 ölçü ve özet verisi yerinde (iskonto −1.000, kapora 2.000, KALAN 3.572,70).
**L2'ye eklenen (PM):** (1) `commitEditingRoomName` de L-b korumasına girsin (bugün korumasız; açık bir ad taslağı kilitten sonra commit edilirse oda adı değişebilir; özete geçiş taslağı zaten commit ettiği için pratikte oluşmuyor ama tek kural "kilitliyse yazma" olsun). (2) Ölçü ekranında not düğmeleri kilitliyken notu yalnız gösterir, düzenleme alanı açılmaz (`openNote` UI durumu, `setNote` zaten engelli). (3) Rozet testi (§5/5'in kalan yarısı) L2'de.
L1 emülatörde doğrulandı; push edildi.

### L2 notları (dev, 2026-10-12)

**readOnly akışı:** `MeasurementScreen` seçili siparişin kilidinden TEK yerde türetir (`useMeasurementStore(isSelectedOrderLocked)`) ve `ReadOnlyContext` (`src/screens/measurement/readOnlyContext.ts`, `useReadOnly()`) ile ağaca bir kez verir. Prop zinciri yok.
**Hangi bileşen neyi gizliyor/etkisizleştiriyor:** `TopBar` düğme "Sipariş Özeti" (aynı yere gider) · `CanvasHeader` "+ Pencere Ekle", geri al/ileri al ve ayraç gizli ("Ölçüler cm" kalır) · `RoomList` "+ Oda Ekle" gizli, `EmptyCanvasState` (oda yoksa) "Oda Ekle" gizli · `RoomRow` ⋮ gizli (ad düzenleme zaten açılmaz) · `CanvasContent` ölçü kutusuna (genişlik/yükseklik) dokunmak yalnız pencereyi seçer, tuş takımı açmaz; `useCanvasViewport`a `windowDragDisabled` eklendi: seçili pencere sürüklenmez (yoksa görsel kayıp geri sıçrardı), kaydırma/zoom/Sığdır serbest · `PropertiesPanelHeader` sil gizli · `WidthSegmentsSection` "+ Duvar/+ Cam" gizli · `WidthSegmentRow` yukarı/aşağı/sil gizli, tip çevirme disabled · `ProductsSection` "+ Perde Ekle" gizli · `ProductRow` sil gizli, ölçü çipleri ve Rüstik anahtarı disabled · `NoteMenuButton` kilitliyken menü yok: not varsa dokunmak notu doğrudan açar, not yoksa düğme çizilmez (Camı Değiştir de böylece kalkar) · `NoteSheet` salt okunur: not düz metin, "Notu Sil"/"Kaydet" yok, tek "Kapat".
**Kumaş ve fiyat kararı:** salt okunur pencere YAZILMADI (daha az kod): kumaş seçiliyse satır yalnız gösterilir (`disabled`, dokununca bir şey açılmaz); kumaş seçilmemişse "Kumaş ve fiyat" düğmesi çizilmez. `PricingModal` kilitliyken hiç açılmaz.
**Özet:** `MoneyCard` Kalan'ın altında "Siparişi Kilitle" (`bg-primary`, birincil) / kilitliyken "Siparişi Düzenlemeye Aç" (beyaz, `border-line-strong`, ikincil). İskonto kilitliyken `ReadRow` (değer görünür, tuş takımı yok). `AccessoryGroup` `locked`: "+ Kalem Ekle" ve ⋮ yok, satır dokunulamaz. Kapora ve teslim tarihi açık. Onaylar `src/components/shared/confirmOrderLock.ts` (`confirmLockOrder`, `confirmUnlockOrder`; üç yerden tek fonksiyon).
**Renk token'ları:** yeşil şerit (`src/components/shared/LockedStrip.tsx`, özet + ölçü ekranı aynı bileşen): zemin `primary-light`, alt kenar `primary-border`, onay dairesi `bg-primary` + beyaz `check`, metin `primary-dark`, "Düzenlemek için aç" beyaz zemin + `primary-border` + `primary-dark`. Rozet "Tamamlandı": tasarım s.2'deki yeşil rozet = `primary-light` / `primary-border` / `primary-dark`. DİKKAT: bu `measuring` rozetiyle aynı token'lar, yani iki durum renkle ayrılmıyor, yalnız metinle ("Ölçü alınıyor" / "Tamamlandı"); ayrım istenirse PM karar versin (yeni renk uydurmadım).
**Diğer:** `orderBadgeLabel` (saf, `domain/order.ts`) rozet metnini üretir, `OrderStatusBadge` artık `order` alır. `commitEditingRoomName` kilitliyken adı yazmaz, düzenlemeyi kapatır (PM maddesi 1). Test: 867 -> 870 (rozet 2, commit 1).
**Emülatör (emulator-5554, release APK):** Test #1: Siparişi Kilitle -> "Sipariş eksiklerle kilitlensin mi?" metni "2 ölçü eksik · 3 satırın fiyatı eksik" (şeritle aynı) -> Yine de Kilitle -> yeşil şerit "Sipariş tamamlandı · 12.10.2026"; iskonto dokunulunca açılmadı, + Kalem Ekle yok, kapora 2.000 -> 3.000 değişti ve KALAN 3.572,70 -> 2.572,70; ölçü ekranında şerit, 297 kutusuna dokunmak tuş takımı açmadı (yalnız pencere seçildi), panelde + düğmeleri/⋮/sil yok, üst düğme "Sipariş Özeti"; müşteri detayında rozet "Tamamlandı"; uygulama kapat-aç sonrası hâlâ kilitli; "Düzenlemek için aç" -> onay -> açıldı, + Pencere Ekle/geri al/+ Oda Ekle/⋮ geri geldi, "Siparişi Tamamla". Sipariş AÇIK bırakıldı. Not: test için kapora 2.000 yerine 3.000 kaldı.
**Üst çubuk alt satırı (PM cihaz bulgusu):** `TopBar` alt satırı sabit "Ölçü alınıyor" yazıyordu; saf `measurementSubtitle(order, roomName)` (`domain/order.ts`) rozetle aynı `orderBadgeLabel`'dan üretir (kilitliyse "Sipariş #N · Tamamlandı · Oda 1"; açıkta draft ise "Taslak" çıkar, rozetle tutarlı). Kalan `orderStatusLabel` kullanımı yalnız `orderBadgeLabel` içinde (domain); ekranlarda başka durum metni yok. Test 870 -> 873. Emülatörde kilitliyken "Tamamlandı", kilit açılınca "Ölçü alınıyor".

### L2 sonucu ve §7 cihaz doğrulaması (PM, 2026-10-12, `c213b7e` + `29888e1`, SM-X210 release APK): 6/6
tsc temiz, jest 873/873. Binary yok. Salt okunur bilgi `ReadOnlyContext` ile tek yerden.
1. ✓ Kaldırmadan kurulum; veriler yerinde, iki sipariş "Ölçü alınıyor".
2. ✓ Fiyat Test #6 → Siparişi Kilitle → "Sipariş eksiklerle kilitlensin mi?" + "2 ölçü eksik · 2 satırın fiyatı eksik" (şeritle aynı) → Yine de Kilitle → yeşil şerit "Sipariş tamamlandı · 12.10.2026" (tasarım s.6 ile aynı düzen).
3. ✓ Kilitliyken iskonto dokunuşu tuş takımı açmıyor, "+ Kalem Ekle" ve kalem ⋮ yok; kapora 3.000 → 4.000, KALAN 8.500; teslim tarihi 24 → 25.10.2026.
4. ✓ Ölçü ekranı: 297 kutusu, tül genişlik çipi, "Kumaş ve fiyat" satırı dokunulunca hiçbir şey açılmıyor; + düğmeleri, ⋮, sil, geri al yok; üst düğme "Sipariş Özeti".
5. ✓ Müşteri detayı rozeti "Tamamlandı"; force-stop sonrası kilitli; Yedek → Drive (Drive'da görüldü) → kaldır → kur → Geri Yükle → kilitli geri geldi, kapora 4.000 / KALAN 8.500 / 25.10.2026 yerinde.
6. ✓ Düzenlemek için aç → "Sipariş düzenlemeye açılsın mı? Kilit kalkar; ölçüler ve fiyatlar yeniden değiştirilebilir." → Düzenlemeye Aç → şerit turuncu, + Kalem Ekle ve Siparişi Kilitle geri, iskonto tuş takımı açılıyor, ölçü ekranında + Pencere Ekle ve "Siparişi Tamamla"; rozet "Ölçü alınıyor".
**PM'in bulduğu pürüz (düzeltildi, `29888e1`):** ölçü ekranı alt satırı kilitliyken "Ölçü alınıyor" diyordu → `measurementSubtitle` / `orderBadgeLabel`; tablette açık "Sipariş #6 · Ölçü alınıyor · Oda 1", kilitli "Sipariş #6 · Tamamlandı · Oda 1".
**Sahibine soru (bloklamaz):** "Tamamlandı" ve "Ölçü alınıyor" rozetleri aynı yeşil token'larla, yalnız metinle ayrılıyor (tasarım s.2).
Test sonunda Fiyat Test #6 açık bırakıldı. Geçti; push, arşiv.
