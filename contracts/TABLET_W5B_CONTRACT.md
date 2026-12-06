# Tablet W5b: Salt Okunur Mod + Tolerans + Parolamı Unuttum — Contract

**Tarih:** 2026-12-06 · **PM:** Opus · **Dev:** Sonnet
**Durum:** TASLAK (sahibi kararları onaylı, vault faz2 §9.8; devret bekleniyor).
**Kaynak:**
- vault `perde-app-faz2-tasarim.md` §9.7, §9.8. CLAUDE.md kural 6, 2026-12-06'da güncellendi.
- Kilitli sipariş altyapısı `contracts/archive/` F1-8 (store koruması, salt okunur ölçü ekranı).
- `mobile/src/domain/accountAccess.ts`, `mobile/src/store/authStore.ts`, `mobile/src/screens/shell/SubscriptionStrip.tsx`.
- Sunucu: `app.company_writable()` bitiş + 7 gün sonuna kadar yazmayı kabul eder. **Sunucuda değişiklik yok.**

Kod `mobile/` altında. Dev push etmez, AAB yüklemez. `supabase-js` yalnız `mobile/src/remote/` içinde kullanılır (kural 5). Contract dışı gerekirse dur, PM'e dön.

---

## 1. Erişim durumları (`evaluateAccess`)
`left = daysLeft(subscriptionEndsOn, sunucu saati tahmini)`. Bitiş günü 0'dır.

| Koşul | Sonuç |
|---|---|
| `!active` | `locked` (`inactive`), tam kilit ekranı, aynen |
| `left >= 0`, owner, `left <= 6` | `warning`, bugünkü şerit, aynen |
| `left >= 0` | `open` |
| `-7 <= left < 0` | **`grace`** (`readOnlyFrom` = bitiş + 8 gün). Tam kullanım. **Yalnız owner'a** şerit gösterilir. |
| `left < -7` | **`readOnly`**. Herkese şerit gösterilir. |

`locked` + `subscription` sonucu kalkar, tablet abonelik yüzünden artık tam kilitlenmez.

## 2. Salt okunur mod
1. **Tek kapı store'da:** bütün yazma eylemleri (müşteri, sipariş, oda, pencere, ölçü, ürün, fiyat, aksesuar, ödeme/kapora, sözleşme/imza, katalog, pile, firma ayarları, sözleşme maddeleri, logo, kilit/kilit açma, arşivleme, silme, Geri Yükle) `readOnly` iken reddedilir.
   - Desen kilitli siparişteki store korumasının aynısıdır, yeni bir kontrol yolu icat edilmez.
   - Reddedilen eylem veriye dokunmaz.
2. **Arayüz:** yazma düğmeleri gizlenir ya da pasif olur (Müşteri Ekle, Sipariş Aç, Oda Ekle, Ölçü girişi, Ürün Ekle, düzenleme menüleri, Ayarlar formları).
   - Ölçü ekranı, kilitli siparişteki salt okunur görünümle açılır.
   - Dokunulan pasif öğe bir şey yapmaz. Ayrı uyarı penceresi açılmaz, üstteki şerit yeterli.
3. **Açık kalanlar:**
   - müşteri ve sipariş listeleri, arama, Arşiv
   - Sipariş Özeti görüntüleme
   - PDF paylaş ve yazdır (teklif, imalat föyü, sözleşme)
   - **Yedek Al**
   - Senkron çekme (gönderilecek değişiklik olmaz)
   - Çıkış Yap (K6 kuralları aynen)
4. Salt okunurdan açığa dönüş (ödeme onaylanınca): bir sonraki durum yenilemesinde, yani açılışta, ön plana gelişte ya da senkronda kendiliğinden açılır. Yeniden giriş gerekmez.

## 3. Şeritler (metinler aynen; kural 6: ödeme yönlendirmesi, web adresi, numara yok)
- **grace (owner):** "Hesabınızın süresi doldu. {readOnlyFrom gg.aa.yyyy} tarihinden sonra yeni kayıt yapılamaz. Sistem yöneticinizle görüşün."
- **readOnly (herkes):** "Hesabınız aktif değil. Kayıtlarınızı görebilir ve PDF alabilirsiniz. Sistem yöneticinizle görüşün."
- Yer ve görünüm mevcut `SubscriptionStrip` ile aynıdır. readOnly şeridi kapatılamaz.

## 4. Parolamı unuttum
1. Giriş ekranında parola alanının altında **Parolamı unuttum** bağlantısı bulunur. Tıklanınca giriş ekranında ayrı bir görünüm açılır, yeni bir rota gerekmez.
   - E-posta alanı, giriş ekranındaki değerle dolu gelir.
   - **Sıfırlama Bağlantısı Gönder** düğmesi.
2. Çağrı `mobile/src/remote/` içindeki bir fonksiyonla `resetPasswordForEmail` yapılır. E-posta şablonu W2'deki, bağlantı web panelin sıfırlama sayfasına gider.
3. Sonuç metinleri:
   - Başarı ve "kullanıcı yok" aynı mesajı verir (hesap varlığı sızmasın): "Bu adrese kayıtlı bir hesap varsa parola sıfırlama bağlantısı gönderdik. Gelen kutunuza ve istenmeyen posta klasörüne bakın."
   - Hız sınırı: "Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin."
   - Ağ yok: mevcut çevrimdışı giriş mesajı deseni kullanılır.
   - 60 saniye tekrar gönderme beklemesi bulunur.
4. Geri bağlantısı: "Girişe dön".

## 5. Sürüm
- `versionCode` 20, `versionName` 1.0.19.
- Yerel şema ve senkron sürüm kapısı değişmez (`min_client_schema` aynı).
- Captcha ya da Turnstile **yok** (§9.8).

## 6. Testler (jest)
- `evaluateAccess` sınırları: left = 0, −1, −7, −8. Owner ve çalışan için grace şeridi farkı, pasif kullanıcı.
- Store: readOnly iken her yazma eylem grubundan en az birinin reddi, Yedek Al ve PDF yolunun açık olması, readOnly → open dönüşü.
- Parolamı unuttum: başarı ve kullanıcı yok aynı mesaj, hız sınırı, ağ hatası (remote modül mock'lanır).
- `npx tsc --noEmit` temiz, `npx jest` tamamı geçer.

## 7. Doğrulama (dev, emülatörde)
1. `cd android && ./gradlew assembleRelease`, emülatöre kurulum.
2. Yerel ya da mock durumla üç senaryo:
   - grace (owner şeridi var, çalışan için yok, yazma çalışıyor)
   - readOnly (şerit var, Müşteri Ekle yok, sipariş açılınca ölçü salt okunur, PDF paylaşılabiliyor, Yedek Al çalışıyor)
   - pasif kullanıcı (tam kilit)
   - Ekran görüntüleri her senaryo için.
3. Parolamı unuttum ekranı ve mesajları. Gerçek e-posta gönderimi PM doğrulamasında yapılır.
4. Uzak Supabase'e yazma yapılmaz. Durum simülasyonu için test/mock yolu kullanılır, gerçek firmanın tarihi değiştirilmez.

## 8. Alt görevler
- **W5b-1:** erişim durumları + store kapısı + testler.
- **W5b-2:** arayüz (şeritler, pasif düğmeler, salt okunur ölçü ekranı) + testler.
- **W5b-3:** Parolamı unuttum + testler.
- **W5b-4:** sürüm numarası.
- Her alt görev ayrı commit.

## 9. PM doğrulaması
- Emülatörde release derlemesiyle, kalıcılık için force-stop → aç adımıyla: test firmasının (Arslan Perde) bitiş tarihi **sahibinin onayıyla** geçici olarak değiştirilir. Önce dün yapılır (grace), sonra 9 gün önce (readOnly). Ödeme onayıyla açılış denenir. Bitiş geri alınır.
- Parolamı unuttum için gerçek e-posta gönderilir ve web sayfasında parola sıfırlanır.
- Sonra AAB (kod 20) derlenir. Kapalı teste yükleme sahibindedir.
