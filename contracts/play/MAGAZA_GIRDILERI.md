# Play Console girdileri — Perde Studio

**Tarih:** 2026-10-22 · **Güncelleme:** 2026-12-07 (bulut + giriş + web panel; §2 son bölüm, §4, §5 yeniden) · **PM** · Kaynak: `contracts/PLAY_YAYIN_CONTRACT.md` §4, landing ana sayfa metni (`LANDING_CONTRACT.md` §3), `contracts/landing/gizlilik-politikasi.md`.
Metinler Play Console'a sahibi tarafından yapıştırılır. Metin ↔ site çelişirse site ve gizlilik politikası kazanır.

## 1. Uygulama oluşturma
- Uygulama adı: **Perde Studio**
- Varsayılan dil: **Türkçe (tr-TR)**
- Uygulama / oyun: **Uygulama** · Ücretsiz / ücretli: **Ücretsiz** (ücretsiz seçimi sonradan ücretliye dönmez; uygulamada ödeme yok, kural 6)
- Paket adı ilk AAB ile kilitlenir: `com.perdestudio.app`
- Play App Signing: **açık** (Google'ın önerdiği; upload anahtarı EAS'ta, P4)

## 2. Mağaza girişi
**Ad (≤30):** Perde Studio

**Kısa açıklama (≤80):**
Perde ölçüsü, teklif, ürün takibi ve takvim. Telefonda ve tablette.

**Uzun açıklama (≤4000):**
Perde Studio, perde dükkânları için ölçü, teklif ve iş takip uygulamasıdır. Telefonda ve tablette çalışır, kayıtlarınız iki cihazda da aynıdır. Pencere ölçüsünü kağıt yerine uygulamaya girersiniz: çizim kendiliğinden oluşur, teklif ve imalat föyü tek dokunuşla hazır olur.

Nasıl çalışır
• Müşteriyi ve odaları ekleyin
• Ölçüleri girin, çizim kendiliğinden çıksın
• Teklifi paylaşın, ürünleri ve teslimi takip edin

Parametrik pencere çizimi
Elle çizim yok. Duvar ve cam parçalarını girersiniz, pencere ölçekli çizilir; eksik ölçü "?" ile işaretlenir.

Tül, fon, güneşlik, stor, jaluzi, plise
Her ürün pencerenin üzerinde katman olarak görünür; zincir yönü, çift tül, rustik dahil.

Kumaş kataloğu ve pile
Kendi kumaşlarınızı ve pile katsayılarınızı girin; miktar ölçüden önerilir, isterseniz düzeltirsiniz.

Ürün takibi
Hangi ürün sipariş edilmedi, hangisi imalatta, hangisi mağazada: markaya göre tek listede görün, sipariş föyünü gönderin.

Takvim ve hatırlatmalar
Ölçü ve montaj randevularınızı ekleyin; randevu ve teslim yaklaşınca uygulama kapalıyken de bildirim alın.

Teklif ve imalat föyü
Müşteriye teklif, atölyeye imalat föyü: çizimiyle birlikte PDF olarak paylaşın ya da yazdırın.

Sözleşme ve imza
Kendi sözleşme maddelerinizi yazın; müşteri ve siz telefonda ya da tablette imzalayın.

Ödeme ve rapor
Kaporayı ve ödemeleri işin içinde tutun; aylık ciroyu, alınan parayı ve kalan alacağı görün.

İnternetsiz çalışır, verileriniz güvende
Ölçüyü internet olmadan alırsınız; bağlantı gelince değişiklikler firmanızın bulut alanına kendiliğinden gönderilir. Cihazınız bozulsa ya da değişse bile giriş yapınca bütün kayıtlarınız geri gelir. Verileriniz yalnız sizin firmanıza açıktır; reklam yok, izleme yok.

Kullanmak için bir Perde Studio hesabı gerekir.

Pencereyi çizim üzerinde düzenlemek için tablet gerekir.

**Kategori:** İş · **Etiketler:** (Console önerilerinden) iş, verimlilik
**İletişim e-postası:** iletisim@perdestudio.com.tr · **Web sitesi:** https://perdestudio.com.tr · Telefon: boş
**Gizlilik politikası URL'si:** https://perdestudio.com.tr/gizlilik

## 3. Grafikler (hazır, `contracts/play/img/`, 2026-10-22)
- `icon-512.png`: uygulama simgesi 512×512 (`mobile/assets/icon.png`'den)
- `feature-1024x500.png`: öne çıkan grafik, rozet + yazılı logo + "Ölçüden teslime, perdecinin yanında." (2026-12-29)
- **Ekran görüntüleri 2026-12-29'da yenilendi**, örnek veriyle ("Örnek Perde Atölyesi", "… Örnek" adlı müşteriler), yayındaki sürümün ekranları:
  - `telefon/` 8 adet, 1080×1920 → Console'da **Telefon** bölümü. Sıra dosya adında: bugün, ölçü, iş, işler, takvim, ürünler, teklif, rapor.
  - `tablet/` 8 adet, 2560×1440 → **7 inç** ve **10 inç tablet** bölümleri. Sıra dosya adında: ölçü, özet, ürün takibi, takvim, müşteriler, rapor, teklif, katalog.
  - Eski 8 görsel (2026-10-22) silindi; Console'da her üç bölümde de eskiler kaldırılıp yenileri yüklenir.
- Nasıl çekildi: geçici klasörde ayrı bir yerel Supabase + örnek veri, ona bağlı ayrı paket adlı deneme uygulaması; canlı veriye ve gerçek hesaba dokunulmadı.

## 4. Uygulama içeriği (Politika > Uygulama içeriği)
| Bölüm | Cevap |
|---|---|
| Gizlilik politikası | https://perdestudio.com.tr/gizlilik |
| Uygulama erişimi | **Bazı işlevler kısıtlı** → talimat: aşağıda §4a |
| Reklamlar | Hayır, reklam içermiyor |
| İçerik derecelendirmesi | IARC anketi, kategori "Tüm diğer uygulama türleri" / yardımcı-verimlilik; şiddet, cinsellik, kumar, kullanıcı etkileşimi, konum paylaşımı, dijital satın alma: hepsi **Hayır** → beklenen: 3+ / Herkes |
| Hedef kitle | **18 ve üzeri** (yalnız). Çocuklara hitap etmiyor: Hayır |
| Haber uygulaması | Hayır |
| COVID / sağlık / finans özellikleri | Yok |
| Devlet uygulaması | Hayır |
| Veri güvenliği | aşağıda §5 |
| Hesap silme | `https://perdestudio.com.tr/account-deletion` (§5 ile aynı) |

### 4a. Uygulama erişimi talimatı (Console'a, tr ve en)
- Ad: `İnceleme hesabı` · Kullanıcı adı: perdestudio4 hesabının e-postası · Parola: sahibinde (**bu dosyaya yazılmaz**).
- Talimat: "Uygulamayı açın, giriş ekranında bu e-posta ve parolayla Giriş Yap'a dokunun. Hesap örnek bir perde firmasına bağlıdır ve aboneliği aktiftir; tüm ekranlar açılır. Hesaplar uygulama dışında açılır, uygulamada kayıt ekranı yoktur." / "Open the app and sign in with this email and password on the login screen. The account belongs to a sample curtain shop with an active subscription; all screens are available. Accounts are created outside the app; there is no sign-up screen in the app."
- Hesabın bitiş tarihi 2099, Perde Studio Demo firması (PM 12-04). Üretim başvurusundan önce PM girişi bir kez dener.

## 5. Veri güvenliği formu (2026-12-07, bulut + giriş; sahibi Console'a girdi, önizleme PM'le kontrol edildi)
Gerekçe: uygulama girişte e-posta ve parola gönderir; girilen bütün iş verisi (müşteri, sipariş, imza, firma bilgileri, logo) şifreli bağlantıyla firmanın bulut alanına (Supabase, AB) senkron edilir. Supabase, Cloudflare, Resend bizim adımıza işleyen hizmet sağlayıcılar: Play tanımında **paylaşım değil**. Reklam, analiz, çökme raporu SDK'sı yok; konum toplanmaz. 1.0.21'den beri uygulama sürümü, cihaz modeli ve uygulamaya özel rastgele kimlik toplanır (bkz. §5a). Bu gerekçe iç kayıttır; Console formunda serbest metin alanı yok.

**Genel sorular**
- Uygulamanız gerekli kullanıcı verisi türlerinden herhangi birini topluyor veya paylaşıyor mu? → **Evet**
- Toplanan bütün kullanıcı verileri aktarım sırasında şifreleniyor mu? → **Evet** (HTTPS)
- Kullanıcıların verilerinin silinmesini istemeleri için bir yol sunuyor musunuz? → **Evet**; hesap silme URL'si `https://perdestudio.com.tr/account-deletion`. Kısmi silme sorusu (isteğe bağlı): **Hayır** (Evet ayrı bir kısmi silme sayfası URL'si ister, yok).
- Hesap oluşturma: **Kullanıcı adı + parola**, hesap uygulama dışında (web) açılır.

**Veri türleri** (hepsi: Toplanır **Evet** · Paylaşılır **Hayır** · Geçici işleme **Hayır**)

| Kategori → tür | Ne | Zorunlu mu | Amaç |
|---|---|---|---|
| Kişisel bilgiler → Ad | kullanıcının adı (hesap), müşteri adları | **Zorunlu** (kayıtta ad soyad) | Uygulama işlevi, Hesap yönetimi |
| Kişisel bilgiler → E-posta adresi | giriş e-postası | **Zorunlu** | Hesap yönetimi, Uygulama işlevi |
| Kişisel bilgiler → Telefon numarası | kullanıcının cebi, firma ve müşteri telefonu | **Zorunlu** (kayıtta cep + firma telefonu) | Uygulama işlevi, Hesap yönetimi |
| Kişisel bilgiler → Adres | müşteri ve firma adresi | İsteğe bağlı | Uygulama işlevi |
| Kişisel bilgiler → Diğer bilgiler | sözleşmede T.C. kimlik no, vergi no, imzalar | İsteğe bağlı | Uygulama işlevi |
| Finansal bilgiler → Diğer finansal bilgiler | sipariş tutarları, iskonto, kapora, alınan ödeme | İsteğe bağlı | Uygulama işlevi |
| Fotoğraflar ve videolar → Fotoğraflar | firma logosu (galeriden seçilen tek görsel) | İsteğe bağlı | Uygulama işlevi |
| Uygulama etkinliği → Diğer kullanıcı içeriği | ölçüler, pencere çizimleri, notlar, sözleşme maddeleri, katalog | İsteğe bağlı | Uygulama işlevi |

Seçilmeyenler: konum, web geçmişi, mesajlar, ses, dosyalar, takvim, kişiler, sağlık, uygulama bilgileri ve performans (çökme/teşhis), cihaz veya diğer kimlikler.

### 5a. 1.0.21 (kod 22) ile eklenecekler — cihaz bilgisi (Console'a girildi 2026-12-19, sahibi)
1.0.21'den itibaren tablet açılışta ve girişte bir kez gönderir: uygulama sürümü + versionCode, Android sürümü, cihaz üreticisi + modeli, uygulamaya özel rastgele kimlik (`client_id`, UUID; IMEI/seri no/reklam kimliği değil). Kaynak: `contracts/archive/CIHAZ_BILGISI_CONTRACT.md`. Yukarıdaki "Seçilmeyenler" satırındaki iki kategori artık seçilir; bu yüzden "cihaz kimliği toplanmaz" gerekçe cümlesi de eskidi.

| Kategori → tür | Ne | Zorunlu mu | Amaç |
|---|---|---|---|
| Cihaz veya diğer kimlikler → Cihaz veya diğer kimlikler | uygulamaya özel rastgele kimlik (`client_id`) | **Zorunlu** (kapatılamaz) | Uygulama işlevi |
| Uygulama bilgileri ve performansı → Teşhisler | uygulama sürümü, Android sürümü, cihaz modeli | **Zorunlu** | Uygulama işlevi |

İkisi de: Toplanır **Evet** · Paylaşılır **Hayır** · Geçici işleme **Hayır** · aktarımda şifreli · hesap silinince silinir.
Karar (2026-12-19): sürüm/model "Teşhisler" altında (Google tanımı "teknik teşhis"; "Diğer" listede karşılığı olmayan veri için). Kilitlenme günlükleri ve "Diğer uygulama performans verileri" seçilmedi. Amaç ikisinde de yalnız Uygulama işlevi (destek ve sürüm takibi; analiz/reklam yok). Gerekçe cümlesi: "Reklam, analiz ve çökme raporu SDK'sı yok; konum toplanmaz. Uygulama sürümü, cihaz modeli ve uygulamaya özel rastgele bir kimlik destek ve sürüm takibi için firmanın hesabıyla saklanır."

### 5b. Uygulama bildirimi (FCM) ile eklenecekler — sahibi, telefonlu AAB yüklenirken
"Cihaz veya diğer kimlikler" zaten seçili (bildirim adresi de bu türe girer). Tek değişiklik: amaçlara **Geliştirici iletişimleri** eklenir (duyurular bildirimle de gider). Paylaşılır **Hayır** kalır: Google hizmet sağlayıcı. İzinlere `POST_NOTIFICATIONS` eklendi.

İzinler (`dumpsys` 2026-10-21, 1.0.18'de üç `uses-feature required=false`): INTERNET, ACCESS_NETWORK_STATE, VIBRATE + kütüphane iç izni; kamera, mikrofon, konum yok. Logo ve yedek dosyası sistem seçicileriyle, izinsiz.

## 6. Kapalı test
- Kanal: **Kapalı test** (Alfa). Test kullanıcıları: e-posta listesi "Perde Studio testçileri" — sahibi + perdeci Gmail'i (+ 12 kişi koşulu sahibinin bildiği üzere).
- İlk sürüm: `versionCode 1`, `versionName 1.0.0`. Sonraki derlemelerde EAS `versionCode`'u kendiliğinden artırır (P4, `autoIncrement`).
- Sürüm notu (tr-TR, ≤500):
  İlk Play sürümü. Ölçü ekranı, sipariş özeti, teklif ve imalat föyü PDF'i, sözleşme ve imza, kumaş kataloğu, yedekleme.
- **1.0.40 (kod 41, 1.0.39'un yerine) sürüm notu:**
  Perde Studio artık telefonda. Ölçü alın, perdeyi ve fiyatı girin, teklifi gönderin, sözleşmeyi imzalatın; işlerinizi, takviminizi, bekleyen ürünleri ve alacaklarınızı cebinizden takip edin. Tablete Takvim geldi. Randevu ve teslim yaklaşınca uygulama kapalıyken de bildirim gelir.
- Perdeci geçişi (bir kez): eski uygulamada **Yedek Al** → Drive · Play'den Perde Studio'yu kur · Yedekleme → **Geri Yükle** · müşteri, sipariş, katalog, firma ayarları, logo, imzalar yerinde mi bak · eski uygulamayı kaldır. Geçişten önce prova PM'de (Play contract §5a kalan 1).
