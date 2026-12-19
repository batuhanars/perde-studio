# Web D4b: Panelde ölçü yapısı (oda, pencere, parça ekle/sil/sırala) — Contract

**Tarih:** 2026-12-19 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-19). D4b1 `746bcfb` + D4b2 `fe0d2b9`. PM doğrulaması: mobile tsc temiz, jest 2816/2816; tablet regresyonu release APK ile emülatörde (pencere ekle, + Cam, parça yukarı, parça sil + Geri Al, pencere sil onaylı + Geri Al, oda ekle/adlandır/sil onaylı, force-stop sonrası veri yerinde); panel gerçek sunucuyla (taslak siparişe ilk oda → "Eksik ölçü var", oda adlandır, pencere ekle, "150+5", + Cam, yukarı taşı, parça notu; tablette aynı yapı, not işareti, pencereler tuvalde yan yana; dolu parça/pencere silmede onay, dolu odada onay + Vazgeç; silme tablete öne gelişte senkronla indi). Elle denenmeyen: mekanik bağlı cam silme (shared + eşdeğerlik testinde), panel dar ekran. Gözlem: tablet sipariş ekranından çıkınca panelde "Sahada: Tablet" kalıyor (D4a gözlemi, devral çalışıyor); tablet periyodik çekmez, panel değişikliği öne gelişte/yazımda iner (tasarım).
**Kaynak:** 2026-12-19 D4b beyin fırtınası (sahibi: "Bu 5 maddeyi onayladım"). Önceki: `archive/WEB_D4A_OLCU_DUZELTME_CONTRACT.md` (editör, tutuş, kendiliğinden kaydetme kuyruğu, shared'a taşıma deseni).

Dev push etmez, uzağa uygulamaz. **Sunucu değişikliği beklenmez:** yapı değişikliği de `orderChangeRows(lastSaved, draft)` farkıyla mevcut yazma yolundan gider (yeni satır = insert, silinen = silme, D4a kuyruğu). Fark yolunun oda/pencere/parça **silmeyi** zaten taşıdığını dev ilk iş doğrular; taşımıyorsa dur, PM'e dön. Kod İngilizce, arayüz Türkçe. Contract dışı bir şey gerekirse durur, PM'e döner.

---

## 0. Amaç ve sınır

Panelin ölçü düzenleyicisinde (`/orders/:id/measure`) tabletteki **yapı** işleri yapılır: oda ekle, adlandır, sil; pencere ekle, sil; genişlik parçası ekle (Duvar/Cam), sil, yukarı/aşağı taşı. Ek olarak D4a'dan kalan **parça notu**.

**Tabletle aynı kapsam, fazlası yok:** tablette oda sıralama ve pencere sıralama yok (pencere tuvalde sürüklenir, sırası `sortIndex`). Panelde de yok. Pencerenin tuval konumu panelde değiştirilmez.

**Kapsam dışı:**
- Geri al (D4a kararı, değişmedi).
- Katalog seçicide arama ve "Devam Et"in kaydedilmemiş taslağı uzak değişiklikle birleştirmesi: **cila turu** (sahibi onaylı, 2026-12-19).
- Kilitli (tamamlanmış) siparişte yapı değişikliği: D2'deki "Düzenlemek için aç" olmadan yok.

## 1. Kararlar (sahibi onaylı, 2026-12-19)

1. **Kapsam tabletin aynısı;** iş mantığı tabletle ortak kodda (`shared/`), panel kural yazmaz.
2. **Silmede onay, yalnız içi doluysa.** Panelde geri al yok.
   - Oda: en az bir penceresi varsa onay. Metin tabletteki: başlık "Oda silinsin mi?", gövde `"<ad>" odası ve içindeki tüm pencereler, ölçüler kalıcı olarak silinecek. Bu işlem geri alınamaz.`, tuşlar "Vazgeç" / "Odayı Sil". Penceresiz oda onaysız silinir.
   - Pencere: en az bir ölçü (genişlik, yükseklik) girilmiş, ya da ürün ya da not varsa onay. Başlık "Pencereyi Sil", gövde tabletteki `Bu pencere ve içindeki tüm ölçüler, perdeler silinecek.` Hiçbiri yoksa onaysız.
   - Parça: genişliği ya da notu varsa ya da ona bağlı mekanik/fon varsa onay ("Parça silinsin mi?" + kısa açıklama, ör. "Bu parçanın ölçüsü ve notu silinecek; bağlı perdeler komşu cama taşınır."). Boşsa onaysız.
   - "Dolu mu" kararı saf bir fonksiyon, shared'da, testli (ör. `shared/domain/structureEdits.ts` içinde `roomHasContent`, `windowHasContent`, `segmentHasContent`).
3. **Sıralama yalnız parçada, yukarı/aşağı tuşlarıyla** (tablet `moveSegmentUp/Down`). Sürükle-bırak yok. İlk parçada "yukarı", sonuncuda "aşağı" pasif.
4. **Kilitli sipariş:** yapı tuşları görünmez (D3/D4a deseni, `isOrderLocked`).
5. **D4a sapmaları:**
   - **(a) Kumaş "son kullanılan": BU TURDA YOK** (sahibi, 2026-12-19). `fabrics.last_used_at` buluta gitmez, bilerek yerel (`shared/sync/mapping.ts`); panelden seçim tabletin sırasını etkileyemez. Panel seçicinin sırası cila turunda aramayla birlikte ele alınır. Dev bu maddeye dokunmaz.
   - **(b) Parça notu:** bu turda. `setNoteInRooms(..., { kind: 'segment', segmentId })` zaten shared'da; panelde parça satırında not kutusu/düğmesi, etiket tabletteki (`noteTargetInfo`).

## 2. Ortak kod (`shared/`)

Tablet eylemleri (`mobile/src/store/measurement/roomActions.ts`, `windowActions.ts`) bugün `set`/`mutate` içinde `roomTree.ts` + `mobile/src/lib/arrays.ts` (`reindex`, `preserveIdentity`) + `mobile/src/lib/roomName.ts` (`normalizeRoomName`) ile çalışıyor. D4a deseniyle **saf çekirdekler** shared'a taşınır, ör. `shared/domain/structureEdits.ts`:

- oda: `addRoomToRooms(rooms) → { rooms, roomId }` (ad `nextRoomName`, sıra `reindex`), `removeRoomFromRooms(rooms, roomId)`, `renameRoomInRooms(rooms, roomId, name)` (normalize + boş ad reddi, kimlik korunur);
- sipariş durumu: ilk oda eklenince `markOrderMeasuring` (taslak → ölçü alınıyor, geri dönmez) — tabletteki kural aynen, panel de uygular;
- pencere: `addWindowToRoom(rooms, roomId, baseBoxDp) → { rooms, windowId }` (`createWindow` + `windowWidthUnits`), `removeWindowFromRooms` (zaten shared);
- parça: `addSegmentInRooms(rooms, windowId, kind, catalog)` (ilk cama camsız mekanikleri bağlar + otomatik miktar yeniden hesap), `removeSegmentInRooms(rooms, windowId, segmentId, catalog)` (fonlar kenara döner, mekanikler komşu cama taşınır/silinir + miktar), `moveSegmentInRooms(rooms, windowId, segmentId, 'up' | 'down')`;
- taşınan yardımcılar: `nextRoomName`, `markOrderMeasuring`, `reindex`, `preserveIdentity`, `normalizeRoomName` (shared'da tek kopya, tablet oradan import eder).

**Panelde `baseBoxDp`:** tablet ekranının gerçek kutu genişliğini panel bilmez. Panel referans kutuyu (`LAYOUT.windowBox` karşılığı 390, `shared/domain/window.ts` `GAP_UNITS` yorumundaki referans) shared'da adlandırılmış bir sabitle verir. Sonuç: panelden eklenen pencere tablet tuvalinde en sağdaki pencerenin yanına yerleşir; komşuya binerse perdeci sürükler (mevcut davranışla aynı uyarı, `windowWidthUnits` yorumu).

Seçim, satır içi ad düzenleme durumu, klavye kapatma, geçmiş (`historyByRoom`) **tablette kalır**. Tablet store taşınan fonksiyonları kullanır; **davranış değişmez** (oda ekleme/silme/adlandırma geçmişe girmez, pencere/parça işlemleri `mutate` ile geri alınabilir kalır, kilit korumaları aynen).

**Testler (mobile jest):** her taşınan fonksiyon için eşdeğerlik (eski store sonucuyla aynı) + kilitli sipariş + parça ekle/sil sonrası otomatik miktar + mekanik taşıma + "dolu mu" fonksiyonları. Mevcut store testleri değişmeden geçer.

## 3. Panel

- **Sol liste** (`MeasureRoomList`): oda başlığında ⋮ menü "Adını Değiştir" / "Odayı Sil"; ad değiştirme satır içinde (Enter/odak çıkışı yazar, Esc vazgeçer, boş ad eski adı korur). Oda altında "+ Pencere Ekle". Listenin altında "+ Oda Ekle". Yeni oda/pencere eklenince seçilir; pencere silinince seçim aynı odanın başka penceresine, yoksa boşa düşer.
- **Sağ panel başlığı:** "Pencereyi Sil" (tabletteki gibi seçili pencerenin başlık satırında).
- **Parça satırları** (`MeasureWindowForm`): her satırda yukarı/aşağı, sil, not. Altında "+ Duvar" / "+ Cam" (tabletteki etiketler).
- Hiç oda yoksa boş durum: "Henüz oda yok" + "Oda Ekle" (metin tabletteki boş durumla aynıysa onu kullan).
- Tüm işlemler taslağa anında uygulanır, D4a kuyruğuyla kendiliğinden yazılır; durum göstergesi ve Tekrar Dene aynen. Onay diyalogları mevcut `useConfirm` / AlertDialog.
- Esnek yerleşim (D4a §3c) korunur; dar ekranda tuşlar sığmazsa ⋮ menüye iner.
- Mock modda uçtan uca çalışır.

## 4. Testler / doğrulama (dev)
1. Mobile `npx tsc --noEmit` + `npx jest` tamamı; panel `npm run build` + `npm run lint`.
2. Mock modda (`VITE_USE_MOCKS=true`, `.env.local` değişmez): oda ekle/adlandır/sil (dolu ve boş), pencere ekle/sil (dolu ve boş), parça ekle/sil/yukarı/aşağı, mekanik bağlı camı silme, parça notu; kilitli sipariş; yazma hatası + Tekrar Dene.
3. pgTAP gerekmez (sunucu değişmez).

## 5. Alt görevler (ayrı commit)
- **D4b1** shared: yapı çekirdekleri + yardımcıların taşınması + "dolu mu" fonksiyonları; tablet bağlantısı + eşdeğerlik testleri.
- **D4b2** panel: sol liste oda/pencere işlemleri, pencere silme, parça satırı işlemleri, parça notu, onaylar.

## 6. PM doğrulaması
1. **Canlı** (sahibinin hesabı, D2 Test siparişi): panelde oda ekle → adlandır → pencere ekle → parça ekle/taşı/sil → ölçü gir → tablette aynı yapı, çizim, eksik ölçü sayısı ve Sipariş Özeti. Panelde dolu pencere sil → onay → tablette yok. Taslak siparişe panelden ilk oda → rozet "Ölçü alınıyor".
2. **Tablet sahadayken:** tablet siparişi açıkken panel "Ölçüyü Düzenle" pasif (D1); tablet bırakınca/devralınınca panelden pencere sil → tablet salt okunurken değişikliği senkronla görür, sonra düzenler; çakışma yok.
3. **Tablet regresyonu** (store eylemleri taşındığı için şart): emülatörde release APK, oda ekle/adlandır/sil, pencere ekle/sil + Geri Al, parça ekle/sil/taşı + Geri Al, mekanik bağlı cam silme; force-stop → aç, veri yerinde.
4. Sonra push. Tablet kodu değiştiği için D4b 1.0.22 AAB'sine girer (D4a ile birlikte).
