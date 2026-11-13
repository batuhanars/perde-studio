# Teslim Revize AR: Kapora + Sonraki Ödemeler — Contract

**Tarih:** 2026-11-13 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AQ. **Migration v24** (yeni tablo `order_payments`). **Paket yok.** Kod `mobile/` altında.

İki alt görev, her biri ayrı commit (`Teslim AR1: ...`, `Teslim AR2: ...`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdeci (2026-11-12 istek, 2026-11-13 onay, sahibi aktardı): "Alınan Kapora olsun ama alınan tutar da olsun." Örnek: sipariş günü 12.000 kapora, 3–5 gün sonra 20.000 daha. Kapora ayrı, sonraki ödemeler ayrı yazılır, kalan ona göre düşer. Birden çok ödeme olabilir. Müşteriye verilen kâğıtta (Müşteri Teklifi) görünür. Sahibi (2026-11-13): **imalat föyüne hiçbir fiyat bilgisi girmez** (zaten kural, korunur).

## 0. Değişmeyenler — KİLİTLİ
- `orders.deposit` (Alınan Kapora) aynen kalır: alan, etiket, tuş takımı, kilitliyken açık.
- Eski siparişler: ödeme yok, Kalan = Genel Toplam − Kapora (bugünkü sonuç birebir).
- İmalat föyü: para satırı yok, ödeme yok.
- Sözleşme: para satırları bugünkü gibi **Tutar · Kapora · Kalan**; ödemeler sözleşmeye **girmez**. Sözleşmedeki Kalan = Tutar − Kapora (belge kendi içinde tutarlı kalsın; sonraki ödeme imzalanmış metni anlamsızlaştırmasın). İmzalı sözleşme anlık görüntüden çizilir, değişmez.
- Fiyat motoru yok (kural 4): ödeme yalnız girilen tutar, hesap yalnız çıkarma.
- Ham `Number()` yok, `parseNum` (kural 2). Boş tutar kayıt açmaz.

## 1. Veri + hesap (AR1)
1. **Migration v24** (`persistence/migrations.ts`, mevcut desen ve açıklama yorumu):
   ```sql
   CREATE TABLE order_payments (
     id         TEXT PRIMARY KEY NOT NULL,
     firm_id    TEXT,
     order_id   TEXT NOT NULL REFERENCES orders(id),
     paid_on    TEXT NOT NULL,          -- YYYY-MM-DD
     amount     REAL NOT NULL CHECK (amount > 0),
     updated_at TEXT NOT NULL,
     deleted    INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
   );
   CREATE INDEX idx_order_payments_order ON order_payments(order_id);
   ```
   Mevcut veriye dokunulmaz. `migrationV24.test.ts` (v23 veritabanı korunur, tablo boş açılır).
2. Domain: `OrderPayment { id; paidOn: string; amount: number }`, `Order.payments: OrderPayment[]` (tarih artan, eşitse ekleme sırası). `rows.ts` okuma/yazma, `TABLE_COLUMNS`, tek yazım yolu store farkı (`diff.ts` / `applyRowOps.ts`) mevcut `order_items` deseniyle. Silme tombstone (`deleted = 1`), mevcut desen.
3. **Yedek:** `backup.ts` tablo listesine `order_payments` (yerine göre, `orders`tan sonra). Eski (v23) yedek geri yüklenince ödeme yok, patlamaz (test).
4. Hesap (`orderSummary.ts`): `paymentsTotal = Σ amount`; `remaining = grandTotal − deposit − paymentsTotal` (negatif olabilir, bugünkü gibi). Sözleşme (`contract.ts`) kendi Kalan'ını `grandTotal − deposit` ile hesaplar (§0).
5. `orderMoneyRows`: Alınan Kapora satırından sonra her ödeme için bir satır, etiket `Ödeme · <GG.AA.YYYY>` (tarih biçimi mevcut tarih biçimleyicisinden), değer tutar; sonra Kalan. Ödeme yoksa satır yok (bugünkü liste birebir). Satır anahtarı ödeme id'sine bağlı (`key` benzersiz).
6. Store (`orderActions.ts`): `addOrderPayment(orderId, amount, paidOn)`, `updateOrderPayment(orderId, paymentId, patch)`, `removeOrderPayment(orderId, paymentId)`. **Kilitli siparişte de çalışır** (kapora ile aynı `allowLocked` izni; kilit korumasının yorumundaki "yalnız kapora ve teslim tarihi" listesi güncellenir).
7. Testler: hesap (ödemesiz = eski sonuç; 12.000 kapora + 20.000 ödeme), satır sırası, sözleşme Kalan'ı ödemeden etkilenmez, store kilitliyken ekle/düzelt/sil, rows gidiş-dönüş, tombstone, yedek eski/yeni.

## 2. Ekran + teklif (AR2)
8. **Sipariş Özeti → `MoneyCard`:** Alınan Kapora satırının altında ödemeler (satır: `Ödeme · 14.11.2026` + tutar), altında kesikli **`+ Ödeme Ekle`** (mevcut "Ekle" görsel dili, `add` token'ları). Sonra Kalan.
   - `+ Ödeme Ekle`: mevcut birimsiz tuş takımı açılır, başlık `Ödeme (TL)`; onaylanınca tarih **bugün** ile kaydedilir. Boş/0 → kayıt açılmaz.
   - Ödeme satırına dokununca küçük pencere (mevcut pencere bileşeni): Tutar (tuş takımı), Tarih (Teslim tarihindeki mevcut tarih seçici), `Ödemeyi Sil`. Yeni bileşen yazmadan önce var olanı ara.
   - Kilitli siparişte de açık (kapora gibi).
9. **Müşteri Teklifi PDF** (`domain/document.ts` + `renderDocumentHtml.ts`): para bölümü `orderMoneyRows`tan geldiği için ödeme satırları kendiliğinden girer; görünüm kapora satırıyla aynı ton. Kalan hero tonunda kalır. Doğrula ve test et: teklifte ödeme satırı var, **föyde hiçbir para/ödeme metni yok**, sözleşme HTML'inde ödeme yok.
10. Eski imzalı sözleşmenin ekindeki teklif anlık görüntüden çizilir, ödeme eklenince değişmez (test).
11. Testler: MoneyCard satır sırası (render testi mevcut desenle), teklif HTML'inde ödeme satırı ve doğru Kalan, föy HTML'inde para yok.

## 3. Kabul (PM emülatörde, release APK, 1.0.14 üstüne yükseltme)
- Eski sipariş açılır, para kartı birebir aynı.
- 12.000 kapora + `+ Ödeme Ekle` 20.000 → satır bugünün tarihiyle, Kalan 32.000 düşer. İkinci ödeme eklenir. Birinin tarihi değiştirilir, sıra tarihe göre. Biri silinir, Kalan geri gelir.
- Kilitli siparişte ödeme eklenir.
- Uygulama kapatılıp açılınca ödemeler durur.
- Teklif PDF'inde kapora + ödemeler + Kalan; föyde para yok; sözleşmede Tutar · Kapora · Kalan (ödemesiz).
- Yedek al → geri yükle sonrası ödemeler durur.

## 4. Rapor
Her commit hash, değişen dosyalar, test sayısı, kullanılan mevcut bileşenler (tuş takımı, pencere, tarih seçici), contract dışı gözlem.
