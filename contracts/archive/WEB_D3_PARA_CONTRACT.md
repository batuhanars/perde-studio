# Web D3: Panelde para (iskonto, kapora, ödemeler, aksesuar, ürün durumu) — Contract

**Tarih:** 2026-12-18 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-18, PM canlı doğrulaması). DEVREDİLDİ (2026-12-18, sahibi: "önerilerini onayladım").
**Kaynak:** vault `perde-app-faz2-tasarim.md` §9.10 "Dilim 2 sırası" (3). Önceki: `archive/WEB_D2_FORMLAR_CONTRACT.md` (yazma yolu, kısmi satır `buildPartialRow`, tutuş claim/release, `OrderHeaderEdit.vue` deseni).

Dev push etmez, uzağa uygulamaz. Bu turda **sunucu değişikliği beklenmez**; gerekirse dur, PM'e dön. Kod İngilizce, arayüz Türkçe. Contract dışı bir şey gerekirse durur, PM'e döner.

---

## 0. Amaç ve sınır

Panelde sipariş sayfasının **Özet** sekmesinde, tabletteki Sipariş Özeti'nin para kısmı düzenlenebilir olur: iskonto, kapora (+ ödeme türü), kaporadan sonraki ödemeler (ekle / düzenle / sil), aksesuar kalemleri (ekle / düzenle / sil), ürün durumu (perde ürünleri, ekler, aksesuar).

**Kapsam dışı (sahibi onaylı):**
- Kumaş / birim fiyat seçimi (ölçü ekranındaki fiyat paneli): D4.
- Yeni perde ürünü ekleme (ölçüden doğar): D4.
- Rol kısıtı: para düzenlemesini şimdilik her kullanıcı yapar. **Açık soru (çalışan dilimi):** kapora/ödemeyi çalışan girebilir mi?
- Ödeme şartları metni, sözleşme, imza: kapsam dışı (imza yalnız tablette).

## 1. Kararlar (sahibi onaylı, 2026-12-18)

1. **Kart başına düğme + küçük pencere** (D2 başlık deseni): pencere açılırken claim (30 dk), Kaydet / Vazgeç'te release. Ayrı "düzenleme modu" yok. Tutuş başkasındaysa düğmeler pasif (D1 tutuş satırı görünür).
2. **Kilit kuralları tabletle birebir.** Tamamlanmış siparişte neyin açık olduğu tablet store korumalarından okunur (`mobile/src/store/measurement/orderActions.ts`: `setOrderDiscount`, `setOrderDiscountDivisor`, `setOrderDeposit`, `addOrderPayment`, `updateOrderPayment`, `removeOrderPayment`, `addOrderItem`, `updateOrderItem`, `removeOrderItem`, `setSupplyStatus`, `markAllOrdered`; kilit koruması `isOrderIdLocked` / `patchOrder`). Panelde ayrı kural yazılmaz: koruma + dönüşüm saf fonksiyon olarak `shared/`a taşınır (D2'deki `editedOrderHeader` / `unlockedOrder` deseni), tablet aynı fonksiyonu kullanır, davranış değişmez.
3. **İskonto girişi tabletteki gibi:** yeni giriş yalnız yüzde ya da bölen; eski tutar iskontosu görünür, yeni tutar girilmez; "iskonto aksesuarı da kapsar" anahtarı tabletteki gibi (`discountIncludesItems`; tablette arayüzde nasıl/varsa öyle). Üçünden en fazla biri dolu kuralı shared'da.
4. **Ürün durumu:** var olan perde ürünlerinde (katman), eklerde ve aksesuar kalemlerinde durum değişir; "Hepsini Sipariş Verildi" (`markAllOrdered`) tablette nasılsa panelde de. Dört durum ve etiketler `shared/domain/supplyStatus.ts`ten.
5. **Hesap shared'dan:** liste toplamı, aksesuar, iskonto, genel toplam, kapora, ödemeler, kalan; panel bugün S3'te gösterdiği hesabı kullanır, yeni hesap yazılmaz. Yuvarlama gösterimi tabletle aynı.
6. **Yazma D2 yolu:** var olan satırlar `buildPartialRow` ile yalnız değişen sütun; yeni satır (ödeme, aksesuar kalemi) tam satır; silme tabletin yaptığı gibi (tombstone / `deleted`, tablette hangisiyse; D2'deki sözleşme tombstone deseni). Sipariş fiyat satırları (`order_prices` vb.) tablet bir alanı değiştirince neyi yazıyorsa panel de aynısını yazar: dev tabletin push yükünü (`flattenOrder` / mapping) okuyup eşler.
7. **Girdi biçimi:** tutarlar Türkçe ondalık (virgül) kabul eder, `parseNum` (shared) ile; boş = `null` (kural 1–2). Ödeme tarihi tarih seçici, varsayılan bugün (tabletteki gibi). Ödeme türü: Nakit / Havale-EFT / Kredi Kartı, zorunlu değil (`PAYMENT_METHODS`).

## 2. Ortak kod (`shared/`)

- Para işlemlerinin dönüşüm + koruma fonksiyonları (yukarıdaki store eylemlerinin saf çekirdeği). Tablet store'u bunları kullanır.
- Tablet form taslak mantığı (`mobile/src/screens/summary/paymentFormDraft.ts` vb.) saf ve panelde de gerekiyorsa shared'a taşınır.
- Testler (mobile jest): her taşınan fonksiyon için eşdeğerlik (tablet eski davranışıyla aynı) + kilit kuralları (kilitliyken hangi işlem geçer, hangisi reddedilir) + iskonto "en fazla biri dolu".

## 3. Panel

- **Özet sekmesi** (`OrderSummaryTab.vue`, `OrderMoneyCard.vue`, `OrderAccessoriesCard.vue`, `SummaryLinesCard.vue` …): kartlara düğmeler:
  - Tutar kartı: İskonto (yüzde / bölen), Kapora (tutar + tür), "Ödeme Ekle", her ödeme satırında düzenle / sil (sil onaylı).
  - Aksesuar kartı: "Kalem Ekle", satır düzenle / sil (ad, miktar, birim, birim fiyat; tablet `AccessoryFormBox` alanları ve doğrulaması). Hediye davranışı tabletteki gibi.
  - Ürün satırları: durum çipi tıklanınca dört durumdan seçim; "Hepsini Sipariş Verildi" tabletteki gibi.
- Her pencere: claim → form → Kaydet (yaz + release) / Vazgeç (release). Hata pencerenin içinde, girilen kaybolmaz. Kaydederken yükleniyor.
- Silme onaylı (AlertDialog), metin tablettekiyle aynı.
- Mevcut shadcn bileşenleri; tablo tasarımına dokunulmaz. Mock katmanında hepsi çalışır.

## 4. Testler / doğrulama (dev)
1. Mobile `npx tsc --noEmit` + `npx jest` tamamı; panel `npm run build` + `npm run lint`.
2. Mock modda (`VITE_USE_MOCKS=true`, `.env.local` değişmez): kilitsiz ve kilitli siparişte her işlem bir kez; tutuşlu siparişte düğmeler pasif; hesap (kalan) her adımda tabletin formülüyle tutar.
3. pgTAP gerekmez (sunucu değişmez); sunucu değişikliği gerekirse dur.

## 5. Alt görevler (ayrı commit)
- **D3a** shared çekirdek + tablet bağlantısı + testler.
- **D3b** panel: iskonto, kapora, ödemeler.
- **D3c** panel: aksesuar kalemleri + ürün durumu.

## 6. PM doğrulaması
Canlı (sahibinin hesabı, D2 Test siparişi): panelde her işlem → tablette Sipariş Özeti aynı (kalan dahil); tablette ödeme ekle → panelde görünür; kilitli siparişte tabletle aynı açık/kapalı alanlar; tutuş başkasındayken pasif. Release APK (tablet kodu değiştiği için) emülatörde regresyon: tablette iskonto, kapora, ödeme, aksesuar, durum birer kez. Sonra push.
