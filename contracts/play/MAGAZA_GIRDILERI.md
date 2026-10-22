# Play Console girdileri — Perde Studio

**Tarih:** 2026-10-22 · **PM** · Kaynak: `contracts/PLAY_YAYIN_CONTRACT.md` §4, landing ana sayfa metni (`LANDING_CONTRACT.md` §3), `contracts/landing/gizlilik-politikasi.md`.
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
Perde ölçüsü, pencere çizimi, teklif ve sözleşme tek tablette.

**Uzun açıklama (≤4000):**
Perde Studio, perde dükkânları için saha ölçü ve sipariş uygulamasıdır. Pencere ölçüsünü kağıt yerine tablette alırsınız: ölçüyü girersiniz, pencere çizimi kendiliğinden oluşur; teklif, imalat föyü ve sözleşme tek dokunuşla hazır.

Nasıl çalışır
• Müşteriyi ve odaları ekleyin
• Ölçüleri girin, çizim kendiliğinden çıksın
• Teklifi paylaşın, sözleşmeyi tablette imzalatın

Parametrik pencere çizimi
Elle çizim yok. Duvar ve cam parçalarını girersiniz, pencere ölçekli çizilir; eksik ölçü "?" ile işaretlenir.

Tül, fon, güneşlik, stor, jaluzi, plise
Her ürün pencerenin üzerinde katman olarak görünür; zincir yönü, çift tül, rüstik dahil.

Kumaş kataloğu ve pile
Kendi kumaşlarınızı ve pile katsayılarınızı girin; miktar ölçüden önerilir, isterseniz düzeltirsiniz.

Teklif ve imalat föyü
Müşteriye teklif, atölyeye imalat föyü: çizimiyle birlikte PDF olarak paylaşın ya da yazdırın.

Sözleşme ve imza
Kendi sözleşme maddelerinizi yazın; müşteri ve siz tablette imzalayın.

İnternetsiz çalışır, veri sizde
Bütün bilgiler tabletinizde durur. Yedeği tek dosya olarak Drive'a alırsınız. Müşteri bilgileriniz bize gelmez. Hesap yok, reklam yok, izleme yok.

Tablet için tasarlandı (yatay ekran).

**Kategori:** İş · **Etiketler:** (Console önerilerinden) iş, verimlilik
**İletişim e-postası:** iletisim@perdestudio.com.tr · **Web sitesi:** https://perdestudio.com.tr · Telefon: boş
**Gizlilik politikası URL'si:** https://perdestudio.com.tr/gizlilik

## 3. Grafikler (PM hazırlar, `contracts/play/img/`)
- Uygulama simgesi 512×512 PNG (32 bit, alfa) — uygulama simgesinden
- Öne çıkan grafik 1024×500 PNG/JPEG — rozet + yazılı logo, lacivert zemin, metin yok ya da tek satır
- Tablet ekran görüntüleri (10 inç): en az 4, PNG/JPEG (webp kabul edilmez), örnek veriyle (Örnek Perde Atölyesi / Örnek Müşteri): ölçü ekranı, sipariş özeti, teklif PDF'i, sözleşme/imza
- Telefon ekran görüntüsü: Play en az 2 ister; aynı tablet görüntüleri yüklenir (uygulama telefonda da kurulabilir, yalnız yatay)

## 4. Uygulama içeriği (Politika > Uygulama içeriği)
| Bölüm | Cevap |
|---|---|
| Gizlilik politikası | https://perdestudio.com.tr/gizlilik |
| Uygulama erişimi | Tüm işlevler kısıtlama olmadan kullanılabilir (giriş yok) |
| Reklamlar | Hayır, reklam içermiyor |
| İçerik derecelendirmesi | IARC anketi, kategori "Tüm diğer uygulama türleri" / yardımcı-verimlilik; şiddet, cinsellik, kumar, kullanıcı etkileşimi, konum paylaşımı, dijital satın alma: hepsi **Hayır** → beklenen: 3+ / Herkes |
| Hedef kitle | **18 ve üzeri** (yalnız). Çocuklara hitap etmiyor: Hayır |
| Haber uygulaması | Hayır |
| COVID / sağlık / finans özellikleri | Yok |
| Devlet uygulaması | Hayır |
| Veri güvenliği | aşağıda §5 |

## 5. Veri güvenliği formu
Gerekçe: uygulamanın sunucusu yok, ağ isteği yok, analiz/çökme raporu SDK'sı yok. Veri cihazdaki SQLite'ta. Yedek, kullanıcının sistem paylaşım menüsünden **kendi seçtiği** uygulamaya gönderdiği bir dosyadır; uygulama veriyi kendisi cihaz dışına aktarmaz.
- Uygulamanız gerekli kullanıcı verisi türlerinden herhangi birini topluyor veya paylaşıyor mu? → **Hayır**
- (Hayır seçilince şifreleme / silme soruları açılmaz.)
- İzinler (`dumpsys` 2026-10-21): INTERNET, ACCESS_NETWORK_STATE, VIBRATE + kütüphane iç izni; kamera, mikrofon, depolama, konum yok. Logo ve yedek dosyası sistem seçicileriyle, izinsiz.

**Faz 2'de değişir:** senkron + giriş gelince form yeniden doldurulur (hesap bilgisi, müşteri verisi sunucuda). O tur contract'ında madde olur.

## 6. Kapalı test
- Kanal: **Kapalı test** (Alfa). Test kullanıcıları: e-posta listesi "Perde Studio testçileri" — sahibi + perdeci Gmail'i (+ 12 kişi koşulu sahibinin bildiği üzere).
- İlk sürüm: `versionCode 1`, `versionName 1.0.0`. Sonraki derlemelerde EAS `versionCode`'u kendiliğinden artırır (P4, `autoIncrement`).
- Sürüm notu (tr-TR, ≤500):
  İlk Play sürümü. Ölçü ekranı, sipariş özeti, teklif ve imalat föyü PDF'i, sözleşme ve imza, kumaş kataloğu, yedekleme.
- Perdeci geçişi (bir kez): eski uygulamada **Yedek Al** → Drive · Play'den Perde Studio'yu kur · Yedekleme → **Geri Yükle** · müşteri, sipariş, katalog, firma ayarları, logo, imzalar yerinde mi bak · eski uygulamayı kaldır. Geçişten önce prova PM'de (Play contract §5a kalan 1).
