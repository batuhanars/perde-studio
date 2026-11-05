# Teslim Revize AK: Ürün Durumu ve Teslim Bildirimi — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AJ. **Migration: v22.** Kod `mobile/` altında.

Üç tur, tur başına en az bir commit: AK1 veri, AK2 özet ekranı, AK3 bildirim. Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz.** Satır sonlarını koru. `git add` dosya adıyla. Contract dosyası commit edilmez. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdecinin isteği, sahibi 11-05. Perdeci ürünün montaj için mağazaya ulaşıp ulaşmadığını elle işaretler, teslim tarihi yaklaşınca kendisine bildirim gelir. **Müşteriye hiçbir şey gitmez.**

## 1. Kararlar (sahibi onaylı)
- **a.** Sabit dört durum; perdeci listeyi düzenleyemez, çünkü bildirim "mağazada" durumunu tanımak zorunda:

| Kod | Ekranda |
|---|---|
| `not_ordered` | Sipariş edilmedi |
| `ordered` | Sipariş verildi |
| `in_production` | İmalatta |
| `in_shop` | Mağazada |

- **b.** Tabloda ayrı satır olan her şeyin durumu var: ürün katmanı, ek kalem (motor vb.), aksesuar. Hediye aksesuar da sayılır. "Siparişe dahil değil" satırlarda durum görünmez, sayıma girmez (`isIncluded`).
- **c.** Durum kilitli ve imzalı siparişte de değişir (`allowLocked`). Kilit açılıp kapanınca korunur.
- **d.** Durum teklif, föy, sözleşme ve imzalı PDF'e basılmaz, fiyatı ve eksik ölçü sayımını etkilemez, sözleşme anlık görüntüsüne girmez.
- **e.** Gün ayarı perdecinin: `shop_settings`te, başta boş. Boşsa bildirim kurulmaz. Saat sabit 09:00 (yerel).
- **f.** Sipariş için "teslim edildi" durumu eklenmez.
- **g.** Yalnız ileriye dönük tek bildirim: bildirim anı geçmişse kurulmaz, gecikme bildirimi yok, geriye dönük telafi yok.

## 2. AK1: Veri ve migration
1. `domain/supplyStatus.ts`: `SupplyStatus` tipi, `SUPPLY_STATUSES` (sıralı), `supplyStatusLabel(status)`. Metinler yalnız burada.
2. Alan: `LayerBase.supplyStatus`, `LayerAddon.supplyStatus`, `OrderItem.supplyStatus`. Yeni doğan satır `not_ordered`. Katman, ek kalem ya da aksesuar üreten bütün yollar bu değerle doğurur; seçenekten kurulan ek kalem silinip yeniden kurulursa `not_ordered` başlar (kabul).
3. **v22** (`persistence/migrations.ts`, yeni eleman, yayınlanmış migration düzenlenmez):
   - `product_layers`, `layer_addons`, `order_items`: `supply_status TEXT NOT NULL DEFAULT 'not_ordered' CHECK (supply_status IN ('not_ordered','ordered','in_production','in_shop'))`
   - `shop_settings`: `delivery_reminder_days INTEGER CHECK (delivery_reminder_days >= 0)`, `NULL` = ayar yok.
4. `persistence/rows.ts` satır tipleri, kolon listeleri ve iki yönlü eşleme; `ShopSettings.deliveryReminderDays: number | null`; `catalogStore` ayar eylemi (`ribbonSpacingCm` deseni).
5. Store (`store/measurement/orderActions.ts` ya da konuya uygun dosya), `patchOrder(..., true)` ile:
   - `setSupplyStatus(orderId, target, status)`; `target`: `{ kind: 'layer', layerId } | { kind: 'addon', layerId, addonId } | { kind: 'item', itemId }`. Bulunamayan hedef ve aynı değer no-op.
   - `markAllOrdered(orderId)`: yalnız dahil olup `not_ordered` olan satırları `ordered` yapar, ileri durumları geri almaz.
6. Saf `orderSupplyCounts(order)` (`domain/supplyStatus.ts`): dört durumun sayısı ve `total`. Dahil katmanlar + onların ek kalemleri + aksesuarlar. Dahil olmayan katmanın ek kalemi de sayılmaz.

## 3. AK2: Sipariş Özeti
1. `SummaryRow`a `supplyStatus` eklenir (`summaryRow`, `summaryAddonRow`). `document.ts` bu alanı kullanmaz.
2. `RoomGroupCard` satırına ve `AccessoryGroup` satırına durum çipi. Dokununca dört seçenekli açılır menü (var olan çapalı menü bileşeni); seçim `setSupplyStatus`. "Siparişe dahil değil" kartında çip yok.
3. Aksesuar satırı kilitliyken `disabled`; **çip bundan etkilenmez**, kilitliyken de çalışır. Çipe dokunmak satırın düzenleme formunu açmaz. Kilitli siparişte başka hiçbir düzenleme açılmaz.
4. Renk: var olan tema tonları, yeni palet yok. `in_shop` başarı (yeşil) tonu, `not_ordered` kehribar, diğer ikisi nötr. Metin her zaman yazılı, yalnız renge dayanılmaz.
5. Liste başında tek şerit (`OrderSummaryScreen`, `total > 0` iken):
   - Sol: `N ürün henüz mağazada değil` ya da `Tüm ürünler mağazada` (bildirimle aynı metin yardımcısı).
   - Sağ: `Tümünü Sipariş Verildi Yap`; yalnız `not_ordered > 0` iken. Onay: `N ürün "Sipariş verildi" olacak.` (`Vazgeç` / `Uygula`), sonra `markAllOrdered`.
6. Esnek yerleşim: dar satırda çip alta iner ya da ad kısalır, sayısal sütunlar bozulmaz. Piksel sabitli genişlik yok.

## 4. AK3: Bildirim
1. **Paket:** bu turda yalnız `expo-notifications` eklenir (`npx expo install`, SDK 54 uyumlu sürüm). ERESOLVE ya da başka bir paket isteği çıkarsa dur, PM'e dön. `app.json` `plugins`e eklenir; bildirim simgesi `./assets/android-icon-monochrome.png`.
2. **Saf çekirdek** `domain/deliveryReminders.ts`:
   `buildDeliveryReminders(orders, customers, daysBefore, now)` → `{ orderId, at: Date, title, body }[]`, en erken önce, en çok `MAX_REMINDERS = 200`.
   - Atlanır: `daysBefore === null`, arşivli sipariş, `deliveryDate === null`, `total === 0`, `at <= now`.
   - `at`: teslim gününden `daysBefore` gün önce, yerel 09:00. UTC'ye çevrilerek gün kaydırılmaz.
   - Başlık: `{Müşteri}, teslime {N} gün kaldı`; `N === 0` ise `{Müşteri}, teslim bugün`. Müşteri bulunamazsa `Sipariş #{numara}`.
   - Gövde: mağazada olmayan varsa `{x} ürün henüz mağazada değil: 2 sipariş edilmedi, 1 sipariş verildi, 1 imalatta` (sıfır olan parça yazılmaz); yoksa `Tüm ürünler mağazada`.
3. **Zamanlayıcı** `notifications/reminderScheduler.ts`: `expo-notifications`ı import eden **tek** yer (dokunma kancası hariç, o da bu klasörde).
   - `syncReminders()`: izin yoksa çıkar; kurulu tüm zamanlanmış bildirimleri iptal eder, listeyi yeniden kurar. Çağrılar sıraya girer, üst üste binmez.
   - Kanal: `delivery-reminders`, ad `Teslim Hatırlatmaları`. İzin istenmeden önce oluşturulur. Tam zamanlı alarm izni istenmez.
   - Tetikler: kalıcılık açıldıktan sonra, yedekten geri yüklemeden sonra (`reloadFromDb`), uygulama öne gelince, store değişince (1 sn gecikmeli).
   - Listenin imzası (JSON) değişmediyse yeniden kurulmaz; böylece ilgisiz değişiklikler bildirim kurmaz.
   - Hata uygulamayı düşürmez, kalıcılığı engellemez.
4. **Dokunma:** bildirim verisinde `orderId`; dokununca `/orders/{orderId}/summary`. Soğuk açılış dahil, kalıcılık kapısından sonra çalışır. Sipariş silinmişse yalnız uygulama açılır.
5. **Ayarlar:** `SETTINGS_TABS`e `{ id: 'notifications', label: 'Bildirimler' }`, tek kart:
   - Etiket: `Teslim tarihinden kaç gün önce bildirim gelsin?` Var olan sayısal tuş takımı, `parseNum`; tam sayı ve `>= 0`, değilse kaydedilmez. `Sil` alanı boşaltır, `0` yapmaz.
   - Alt yazı: boşken `Boş bırakılırsa bildirim gelmez.`; doluyken `Bildirim saat 09.00'da gelir.`
   - Değer ilk girilince izin istenir. Reddedilirse uyarı: `Bildirim izni kapalı. Tablet ayarlarından açabilirsiniz.` ve `Ayarları Aç` (`Linking.openSettings`).

## 5. Testler
1. Migration v21 → v22: mevcut satırlar `not_ordered`, ayar `NULL`, veri korunur. Geçersiz durum `CHECK`e takılır. v21 yedek geri yüklenince taşınır.
2. Satır eşlemesi gidiş-dönüş üç tabloda; diff yalnız değişen satırı yazar.
3. `setSupplyStatus`: üç hedef türü, kilitli ve imzalı siparişte çalışır, sözleşme nesnesi değişmez. Kilitli siparişte `setOrderNote` hâlâ no-op.
4. `markAllOrdered`: `in_production`/`in_shop`u geri almaz, dahil olmayanı değiştirmez.
5. `orderSupplyCounts`: dahil olmayan katman ve ek kalemi sayılmaz, aksesuar ve hediye sayılır.
6. `buildDeliveryReminders`: §4-2 atlama kurallarının her biri; `at` yerel gün ve 09:00; `N = 0` başlığı; gövde çeşitleri; sıra ve `MAX_REMINDERS`.
7. Belgeler: durum değişince teklif, föy ve sözleşme HTML'i aynı kalır.
8. Ayar girdisi: `"3"`, boş → `null`, `"0"`, `"2,5"` ve eksi reddi.
9. `settingsTabList` testi yeni sekmeyle güncellenir.
Zamanlayıcı testinde `expo-notifications` mock'lanır: imza aynıysa kurulmaz, izin yoksa kurulmaz, iptal + kurma sırası.

## 6. Dev notları
Commit'ler: AK1 `5d49403`, AK2 `1c1d134`, AK3-a `3e2f245`, AK3-b `f99f4a6`. Son durum: tsc temiz, jest 129 takım / 2059 test geçiyor. Emülatör ve cihazda doğrulanmadı.

- **AK1:** `domain/supplyStatus.ts` (tip, sıralı liste, metin, `orderSupplyCounts`, bildirim/şerit metin yardımcıları). v22 `MIGRATIONS` sonuna eklendi (CHECK'li). `setSupplyStatus` / `markAllOrdered` `orderActions.ts`te, `patchOrder` yerine küçük bir `patchSupply` ile: kilit korumasının dışında ama seçili siparişin `rooms` kopyasını da yeniden türetiyor (yoksa ölçü ekranı eski durumu görürdü). `OrderItemInput` ve `LayerAddonInput` `supplyStatus`suz; `updateOrderItem` artık `{ ...item, ...fields }` yazıyor (durum korunur). Çok sayıda test fixture'ı `supplyStatus` / `deliveryReminderDays` ile güncellendi, eski migration testlerinin sürüm iddiaları 21 → 22.
- **AK2:** `SupplyStatusChip` (çapalı `ActionMenu`, dört seçenek, mevcut olan radio ikonlu), `SupplyStrip`. Çip kumaş adı sütununun altında; sayısal sütunlara dokunulmadı. Aksesuar satırında çip iç içe `Pressable`, satır `disabled` iken de çalışıyor.
- **AK3-a:** `expo-notifications ~0.32.17` (ERESOLVE yok; 27 geçişli paket geldi, aralarında native `expo-application` ve `badgin`). `app.json` plugin + simge. `buildDeliveryReminders` saf, yerel `Date` bileşenleriyle.
- **AK3-b:** `notifications/` klasörü: `reminderScheduler.ts` (tembel `require('expo-notifications')`), `useReminderSync.ts`, `useReminderTap.ts` + saf `reminderTapTarget.ts`. `startPersistence.ts`e `onReloadedFromDb` dinleyici kaydı eklendi (`reloadFromDb` sonunda çağrılır); bildirim modülü kalıcılığı tanımaz, kalıcılık bildirimi tanımaz. `_layout.tsx`te iki kanca. `NotificationsCard` + `Bildirimler` sekmesi.

**Contract'a eklenen küçük kararlar (PM gözden geçirsin):**
1. `setNotificationHandler` (ön plan: banner + liste, ses ve rozet yok). Contract'ta yok; olmazsa uygulama açıkken gelen bildirim sessizce yutulur.
2. `in_shop` "yeşil" tonu: temada yeşil token yok, kilit şeridinin başarı tonu (`primary` ailesi) kullanıldı; `not_ordered` `eksik-*` kehribar, ara iki durum `surface-alt` nötr.
3. Ayar kartı: tuş takımı kendi içinde ayrıştırıyor; geçersiz (kesirli) değer kaydedilmez ve kartta `Gün sayısı tam sayı olmalı (0 ya da daha büyük).` yazar (contract metni yok, ben ekledim). Kart açılışta, ayar doluyken izin kapalıysa da uyarıyı gösterir.
4. `buildDeliveryReminders` bozuk teslim tarihini (`2026-02-31`) atlar.
5. İzin yokken `syncReminders` listeyi iptal ETMEZ (çıkar), imzayı işlemez; izin gelince bir sonraki tetik kurar. Gün ayarı boşalınca (izin varsa) kurulu bildirimler iptal edilir.
**PM eki (2026-11-05):** madde 6 AK4 `118faa6` ile kapandı. Kapalı uygulamada dokunma AK5 `8093605` ile düzeldi; kök neden kesinleşmedi, emülatörde çalışıyor.

6. Geri al (undo) bilinen kenar: oda geçmişi anlık görüntüleri `supplyStatus` taşıdığından, bir durum değiştirildikten sonra aynı odada ölçü geri alınırsa eski durum geri gelebilir (durum geçmişe yazılmıyor). Contract bu konuda sessiz; düzeltme için karar gerekir.

## 7. PM doğrulaması (emülatör, release APK, 1.0.9'dan üstüne kurulum)
1. Yükseltme: mevcut veri duruyor, tüm satırlar `Sipariş edilmedi`, güncelleme sonrası bildirim yağmuru yok.
2. Durum değişimi, force-stop → aç sonrası kalıcı (DB dökümüyle). Kilitli ve imzalı siparişte de değişiyor, başka alan açılmıyor.
3. Toplu düğme: onay, yalnız `not_ordered` değişti, sayı doğru. Dahil olmayan satırda çip yok.
4. Üç PDF'te durum yok.
5. Bildirim, emülatör saati ilerletilerek: uygulama kapalıyken geliyor, metin sayıları son duruma göre, dokununca doğru özet açılıyor (soğuk ve sıcak açılış).
6. Durum, teslim tarihi ya da gün ayarı değişince yeniden kuruluyor; teslim tarihi temizlenince ve arşivlenince bildirim gelmiyor.
7. Yeniden başlatma sonrası bildirim korunuyor. Yedekten geri yükleme sonrası yeniden kuruluyor.
8. İzin reddi: uyarı ve `Ayarları Aç` çalışıyor, uygulama bozulmuyor.
9. Birleşmiş manifest: `POST_NOTIFICATIONS` var, `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM` yok (varsa `blockedPermissions`). `mobile/android` git dışı: eklenti ayarları oraya yansıtılır.
10. Bildirim simgesi beyaz kare değil. Dar ekranda özet satırı bozulmuyor (ölçülür).
11. Mümkünse tablette: Samsung pil tasarrufu altında bildirimin zamanı. Geç gelirse sahibine raporlanır.

## 8. Sahibine ve perdeciye not
- Bildirim yalnız bu tablete gelir; telefona bildirim Faz 2 işidir.
- Gün ayarı girilmeden bildirim gelmez, güncellemeyle birlikte perdeciye söylenir.
- Teslim tarihi boş siparişe bildirim gelmez.
- Eski siparişler `Sipariş edilmedi` başlar; teslimi yakın olanların durumu güncellenmezse bildirim yanlış sayı söyler.
- Bildirim anı geçtikten sonra girilen kısa teslimli siparişe bildirim gelmez (§1-g).
