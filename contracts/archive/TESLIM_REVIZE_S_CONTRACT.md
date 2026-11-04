# Teslim Revize S: İmzalı Kayıt Silinebilir, Silinen Kişisel Veri Gerçekten Gider — Contract

**Tarih:** 2026-11-04 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize R. **Migration v18.** Kod `mobile/` altında. Tablette gerçek veri var: migration canlı veriye dokunmaz.

Her iş ayrı commit (`Teslim S1: ...`, `Teslim S2: ...`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Arayüz metni tam Türkçe.

Teslim D-e'deki "imzalı sipariş silinemez" kararı bu contract ile kalkar (sahibi + perdeci, 2026-11-04).

## 1. Kararlar — KİLİTLİ

### S1 · İmzalı kayıt da silinir
1. `canDeleteOrder`, `canDeleteCustomer`, `deleteOrdersOfCustomer`: imza engeli kalkar, `ORDER_SIGNED_REASON`, `CUSTOMER_SIGNED_REASON` kalkar. **Arşiv şartı da kalkar** (sahibi kararı, 2026-11-04): arşivlemek de silmek de serbest, arşivlenen yine arşivden silinir. `NOT_ARCHIVED_REASON` kalkar.
1a. **"Kalıcı Olarak Sil" aktif kayıtlarda da görünür:** müşteri ve sipariş ⋮ menülerinde "Arşivle"nin yanında (sonda, yıkıcı stil), Arşiv ekranındakiyle aynı `requestDeleteCustomer` / `requestDeleteOrder` onayı. Silinen kayıt açık ekrandaysa kullanıcı listeye döner, boş ekranda kalmaz.
2. **Onay metni** (`deleteFlow.ts`), düğmeler aynı "Vazgeç / Sil":
   - İmzalı sipariş: **"İmzalı sözleşmesi de silinecek. Bu işlem geri alınamaz."**
   - İmzalı siparişi olan müşteri: **"Müşteri ve N siparişi kalıcı olarak silinecek. M imzalı sözleşme de silinecek. Bu işlem geri alınamaz."** M, en az bir imzası olan sözleşme sayısı.
   - İmzasız metinler aynen.
3. Sipariş numarası geri verilmez (`orderNumberFloor`) kuralı aynen.

### S2 · Silinen kişisel veri temizlenir
**Sorun:** tombstone (`applyRowOps.ts`) yalnız `deleted = 1` yazıyor; TC, imza, sözleşme görüntüsü, müşteri adı ve telefonu satırda ve `VACUUM INTO` yedeğinde kalıyor. "İmzaları Sil ve Aç" da aynı yoldan geçiyor. Tombstone yalnız kimlik ve silinme bilgisi için gerekir.

1. `applyRowOps` tombstone yazarken aynı `UPDATE` içinde bu tablolarda alanları temizler. Tablo → temizlik eşlemesi tek sabitte:
   - `order_contracts`: `snapshot = ''`, `customer_signature`, `customer_signed_at`, `seller_signature`, `seller_signed_at`, `customer_national_id`, `reopened_at` → `NULL`.
   - `customers`: `name = ''`, `phone`, `address` → `NULL`.
   - `orders`: `note`, `payment_terms` → `NULL`.
   Diğer tablolar bugünkü gibi. Sütun adlarını şemadan doğrula.
2. Satır aynı id ile geri gelirse (`upsert`, "dirilme") bugünkü gibi bütün alanlar yazılır, bozulmaz.
3. **Migration v18:** yukarıdaki üç tabloda yalnız `deleted = 1` satırlara aynı temizlik. Canlı satıra dokunmaz.
4. `loadAll` silinmiş satırı okumaz (doğrula). Boş `snapshot` hiçbir okuma yolunda parse edilmemeli. `order_contracts` tombstone'u sipariş silinince yazılıyor mu doğrula; yazılmıyorsa dar çözüm, §3'e yaz.
5. Yedek: geri yükleme ve eski yedek akışı bozulmaz. Yedek kopyası `VACUUM INTO` olduğu için temizlenen değer yeni yedekte de yoktur.

## 2. Testler
1. `canDeleteOrder` ve `canDeleteCustomer`: arşivli ve arşivsiz, imzalı ve imzasız hepsi `ok`. Fonksiyonlar anlamsız kaldıysa kaldır, çağıranları ve testleri uyarla.
2. Store: imzalı sipariş ve imzalı siparişi olan müşteri silinir; numara geri verilmez.
3. Onay metni saf yardımcıdan: imzasız, tek imzalı sipariş, müşteride M sayımı.
4. Kalıcılık, gerçek veritabanı: imzalı + TC'li sipariş silinince `order_contracts` satırında TC, imza ve görüntü yok, ham satır dökümünde değer aranır ve bulunmaz. Müşteri silinince ad, telefon, adres yok; sipariş notu ve ödeme şartı yok.
5. **"İmzaları Sil ve Aç":** aynı temizlik, satırda TC yok.
6. Yedek dosyasında silinmiş kişinin adı ve TC'si yok.
7. Silinmiş müşteri ve sipariş yeniden yüklenince görünmez; canlı kayıtlar etkilenmez; dirilme yolu bozulmaz.
8. Migration v18: silinmiş satır temizlenir, canlı satır aynen, ikinci migrate no-op, v17 yedeği açılır.
9. Mevcut testleri yeni karara göre güncelle, gerekçesiz silme.

## 3. Dev notları
(Dev buraya yazar: contract'tan sapma, karşılaşılan durum, açık gözlem.)
- S1: `canDeleteOrder`/`canDeleteCustomer` S1b'de tamamen kaldırıldı (arşiv ve imza şartı ggidince anlamsız kaldı); `deletion.ts` yalnız onay metni yardımcılarını taşır (`orderDeleteMessage`, `customerDeleteMessage`, `countSignedContracts`). `removeCustomerRecord` (customerStore) arşiv şartını bıraktı, aksi halde aktif müşteri silinemezdi. `requestDeleteCustomer/Order` isteğe bağlı `onDeleted` alır; müşteri detayında `goBack` verilir (silinince listeye döner). Sipariş silince ekran değişmez, satır listeden kalkar.
- S1b menüler: müşteri kartı ⋮ ve sipariş satırı ⋮ (CustomerDetailScreen) "Kalıcı Olarak Sil" (danger). Sipariş ölçü/özet ekranlarında ⋮ sipariş silme yok, eklenmedi.
- S2: `TOMBSTONE_PURGE` (`applyRowOps.ts`) tek sabit; migration v18 eşlemeyi elle yazar. `order_contracts` tombstone'u sipariş silinince ve "İmzaları Sil ve Aç"ta zaten yazılıyor (diff çocuk satırı), ek çözüm gerekmedi. `loadAll` `deleted = 0` süzer; boş `snapshot` hiçbir canlı yolda okunmaz. Testler `persistence/migrationV18.test.ts` (ayrıca eski sürüm testlerindeki 17 -> 18).
- Açık gözlem: silinmiş satırlarda şu alanlar hâlâ kalıyor (contract kapsamı dışı): `rooms.name`, `windows.note`, `width_segments.note`, `product_layers.note`, `order_items.name` (serbest metin, kişi adı yazılmış olabilir); `orders.model_no`.
- Cihazda doğrulanmadı (PM işi): menüden silme akışı, onay metinleri, silinince listeye dönüş, gerçek veriyle v18 geçişi.
