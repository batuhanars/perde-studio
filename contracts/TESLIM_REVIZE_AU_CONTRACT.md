# Teslim Revize AU: Ödeme Türü (Kapora + Ödemeler) — Contract

**Tarih:** 2026-11-14 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AT (sözleşmede Alınan Ödeme). AT bitmeden başlama. **Migration v25** (iki sütun). **Paket yok.** Kod `mobile/` altında.

İki alt görev, her biri ayrı commit (`Teslim AU1: ...`, `Teslim AU2: ...`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdeci (sahibi aktardı, 2026-11-14): Sipariş Özeti'nde ödemeye tıklayınca tarih ve tutar düzeltiliyor; ödeme türü de seçilebilsin (nakit, havale, kredi kartı). Sahibi onayı (2026-11-14): sabit liste, zorunlu değil, kaporada da tür var, tür ödeme satırında ve Müşteri Teklifi'nde görünür, sözleşmede görünmez, taksit/komisyon yok.

## 0. Değişmeyenler — KİLİTLİ
- **Sabit liste, üç değer.** Kod (İngilizce): `'cash' | 'transfer' | 'card'`. Arayüz metni: **Nakit · Havale/EFT · Kredi Kartı**. Etiket eşlemesi tek yerde (domain), başka yerde yazılmaz. Liste Ayarlar'a taşınmaz, perdeci tanımlamaz.
- **Zorunlu değil.** Tür `null` olabilir; türsüz ödeme/kapora kaydedilir ve hesaba girer. Eski ödemeler ve eski kaporalar türsüz (`null`) kalır, dönüşüm yok.
- **Hesap değişmez.** Tür hiçbir tutarı etkilemez. Taksit, komisyon, vade yok (kural 4: kural uydurma).
- **Sözleşme:** tür yazılmaz (Kapora kutusu ve AT'deki tek satır "Alınan Ödeme" aynen). İmzalı anlık görüntüler değişmez.
- **İmalat föyü:** para ve ödeme yok (değişmez).
- Kapora ve ödemeler kilitli siparişte de düzenlenir (AR'daki `allowLocked`); tür de öyle.
- Kapora boşaltılınca (`deposit = null`) türü de `null` olur.

## 1. AU1 — Veri + hesap satırları

1. **Migration v25** (`persistence/migrations.ts`, mevcut desen, açıklama yorumu):
   ```sql
   ALTER TABLE order_payments ADD COLUMN method TEXT;
   ALTER TABLE orders ADD COLUMN deposit_method TEXT;
   ```
   **CHECK kısıtı konmaz** (bilinçli): perdeci çek/senet isterse yeni değer migration'sız eklenebilsin. Geçerlilik domain'de: satırdan okurken üç değer dışındaki her şey `null`'a düşer. `migrationV25.test.ts`: v24 veritabanı korunur, mevcut ödeme ve kaporalar `null` türle açılır.
2. Domain: `PaymentMethod` tipi + `PAYMENT_METHODS` (değer + etiket, sıra: Nakit, Havale/EFT, Kredi Kartı) + etiket fonksiyonu, uygun domain dosyasında (`domain/order.ts` ya da `orderSummary.ts`, mevcut düzene göre). `OrderPayment.method: PaymentMethod | null`, `Order.depositMethod: PaymentMethod | null`.
3. `rows.ts`: `method`, `deposit_method` okuma/yazma, `TABLE_COLUMNS` güncel; tek yazım yolu (`diff.ts` / `applyRowOps.ts`) mevcut desenle. Bilinmeyen/bozuk değer → `null` (test).
4. **Yedek:** yeni sütunlar yedeğe girer. Eski (v24, sütunsuz) yedek geri yüklenince tür `null`, patlamaz (test). Yeni yedek gidiş-dönüşte tür korunur (test).
5. Store (`orderActions.ts`):
   - `addOrderPayment(orderId, amount, paidOn, method)` ve `updateOrderPayment` patch'i `method`'u kabul eder.
   - Kapora: `setOrderDeposit` tutarı, yeni (ya da genişletilmiş) eylem türü yazar; ikisi tek pencereden birlikte kaydedildiği için tek eylem tercih edilir (`setOrderDeposit(orderId, amount, method)`). Tutar `null` → tür `null`. Kilitliyken çalışır. Kilit koruma yorumundaki izin listesi güncellenir.
6. `orderMoneyRows` etiketleri (Sipariş Özeti ve Müşteri Teklifi aynı satırları kullanır):
   - Ödeme: `Ödeme · 14.11.2026 · Havale/EFT`; tür yoksa bugünkü gibi `Ödeme · 14.11.2026`.
   - Kapora: `Alınan Kapora · Nakit`; tür yoksa ya da kapora boşsa bugünkü gibi `Alınan Kapora`.
7. Testler: etiketler (türlü/türsüz, kapora boş), hesap türden etkilenmez, store kilitliyken tür yazar, kapora boşalınca tür `null`, rows gidiş-dönüş, bozuk değer → `null`, yedek eski/yeni, sözleşme belgesinde tür metni yok.

## 2. AU2 — Ekran

8. **Tür seçimi bileşeni:** üç seçenek yan yana (çip/segment). Seçiliye tekrar dokunmak seçimi kaldırır (`null`). Dokunma hedefi `TOUCH` sabitleriyle, sabit piksel yok (kural 7). Önce projede benzer seçim bileşeni ara (ölçü ekranındaki seçenek çipleri vb.); varsa onu kullan ya da aynı görsel dili izle. Seçim bileşeni ödeme ve kapora penceresinde ortak.
9. **Ödeme penceresi (`PaymentFormBox`):** Tutar, Tarih, **Ödeme Türü** (yeni), Ödemeyi Sil.
10. **`+ Ödeme Ekle` akışı değişir:** artık doğrudan tuş takımı değil, aynı pencere **yeni ödeme** kipinde açılır: tutar boş ve tuş takımı kendiliğinden açık, tarih bugün, tür boş, `Ödemeyi Sil` yok, başlık `Ödeme Ekle`. Kaydet ödemeyi ekler; tutar boş/0 → Kaydet pasif. Vazgeç hiçbir şey eklemez. (Gerekçe: tür sonradan ikinci bir dokunuşla değil, ödeme girilirken seçilsin.)
11. **Kapora:** `Alınan Kapora` satırına dokununca tuş takımı yerine küçük pencere (`FormModal`): Tutar (tuş takımı, `Alınan Kapora (TL)`), **Ödeme Türü**. Tarih yok. Tutar tuş takımında boşaltılabilir (bugünkü gibi kapora silinir, tür de düşer). Kilitliyken açık.
12. Müşteri Teklifi PDF'inde satırlar `orderMoneyRows`'tan geldiği için tür kendiliğinden girer; doğrula (HTML testinde `Havale/EFT` görünür). Föy HTML'inde para/ödeme/tür metni yok (test).
13. Testler: mevcut render test desenine göre pencere kipleri (yeni/düzelt), tür seçimi ve kaldırma.

## 3. Kabul (PM emülatörde, release APK, önceki sürüm üstüne yükseltme)
- Eski sipariş açılır: kapora ve ödemeler türsüz, para kartı birebir aynı, Kalan aynı.
- `+ Ödeme Ekle` → pencere açılır, tuş takımı açık; 20.000 + Havale/EFT → satır `Ödeme · <bugün> · Havale/EFT`, Kalan düşer.
- Ödemeye dokun → tür Kredi Kartı yapılır; seçiliye tekrar dokunulunca tür kalkar, satır türsüz.
- Kapora satırı → pencere; 12.000 + Nakit → `Alınan Kapora · Nakit`. Kapora boşaltılır → satır `Alınan Kapora`, `—`.
- Kilitli siparişte kapora ve ödeme türü değiştirilir.
- Uygulama kapatılıp açılınca türler durur. Yedek al → geri yükle sonrası türler durur.
- Teklif PDF'inde türler görünür; sözleşmede (imzasız ve imzalı) tür yok; föyde para yok.

## 4. Rapor
Her commit hash, değişen dosyalar, test sayısı (önce → sonra), kullanılan mevcut bileşenler (seçim çipi, pencere, tuş takımı, tarih seçici), contract dışı gözlem.
