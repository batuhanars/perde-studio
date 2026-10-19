# LOGO CONTRACT — firma logosu (Ayarlar → PDF başlığı + sol menü)

**Tarih:** 2026-10-19 · **Durum:** BİTTİ (L1 `cd043ae`, L2 `83d9975`) · **Karar sahibi:** sahibi (2026-10-19: "ilk gerçek işinde sözleşmeye logo basamazsak olmaz", web beklenmez).

Geçmiş: 2026-09-15 "firma adı + logo tablette" (`SIPARIS_AKISI_CONTRACT` §5), 2026-10-13 "logo ayrı tur, perdeci dosyayı verince" (`archive/PDF_BELGE_CONTRACT` §1). Bu o tur. Logo yuvaları zaten var (baş harf kutusu): Ayarlar firma kartı, sol menü tepesi, PDF `brandHeaderHtml`. Logo gelince yuvanın içi görsel olur; logo yoksa bugünkü baş harf davranışı aynen kalır.

İsterler §4'teki "logo Storage (Faz 2)" buluta yüklemeyi anlatır; bu turu engellemez. Faz 2'de senkron turu logoyu oraya taşır.

## 1. Kararlar (PM)

1. **Seçim: `expo-image-picker`** (galeri; iPad'de Fotoğraflar). Logo perdeciye çoğunlukla WhatsApp/galeri üzerinden gelir; `expo-document-picker` iPad'de Dosyalar'ı açar, yanlış yer. Kırpma yok (`allowsEditing: false`), logolar kare değil.
2. **Küçültme: `expo-image-manipulator`.** Uzun kenar en çok **600 px**, **PNG** (saydamlık korunur; JPEG saydam zemini siyaha çevirir). Küçük görsel büyütülmez.
3. **Saklama: SQLite, data URI olarak.** Migration v8: `ALTER TABLE shop_settings ADD COLUMN shop_logo TEXT;` (`data:image/png;base64,...`, yoksa `NULL`). Gerekçe: (a) F1-11 yedeği tek `.db` dosyası, logo içinde olunca yedek/geri yükle logoyu da taşır — ayrı dosya olsaydı geri yüklemede kaybolurdu; (b) `expo-print` HTML'i görseli zaten data URI olarak gömer. 600 px PNG birkaç yüz KB, tek satır.
4. **Paket kurulumu:** ERESOLVE tuzağı var. `npx expo install` düşerse expo'nun seçtiği SDK 54 sürümüyle `npm install <paket>@<sürüm> --force`; `--legacy-peer-deps` KULLANILMAZ (lockfile'dan `expo-linking`'i siler). Sonra lockfile farkı kontrol edilir: yalnız iki paket ve bağımlılıkları eklenmiş olmalı.
5. **iOS izin metni** (`app.json` plugin ayarı, Türkçe): `photosPermission: "Firma logonuzu seçmek için fotoğraflarınıza erişim gerekir."`, kamera ve mikrofon izinleri **kapalı** (`cameraPermission: false`, `microphonePermission: false`) — kamera kullanmıyoruz, gereksiz izin App Store incelemesinde soru getirir.

## 2. Ekranlar

**Ayarlar firma kartı (`ShopInfoCard`):** sol kutu logo varsa logoyu gösterir (`resizeMode: contain`, kutu zemini beyaz, ince `line` kenar), yoksa bugünkü baş harf. Logo düzenlemesi `ShopInfoFormBox`'ın içinde, ad/adres/telefonun üstünde bir satır:
- Logo yokken: "Logo Ekle" düğmesi.
- Logo varken: küçük önizleme + "Logoyu Değiştir" + "Logoyu Kaldır". Kaldır onay sorar ("Logo kaldırılsın mı?"), mevcut onay deseniyle.
- Seçim iptal edilirse hiçbir şey değişmez. Okuma/küçültme hata verirse: "Logo yüklenemedi. Başka bir görsel deneyin." Bilinmeyen biçim (HEIC dahil) manipulator PNG'ye çevirdiği için ayrıca biçim kontrolü yok.
- Logo, formdaki diğer alanlarla birlikte "Kaydet"le yazılır; formdan vazgeçilirse logo değişikliği de geri alınır.
- Kartın açıklama satırı: "Teklif, imalat föyü ve sözleşmenin başlığına basılır." (sözleşme C3'ten beri bu başlığı kullanıyor, eski metin eksikti.)

**Sol menü tepesi (`AppRail`):** logo varsa yuvada logo (`contain`; yuva zemini logo varken **beyaz**, koyu lacivert rail üstünde koyu logolar kaybolmasın). Yoksa bugünkü davranış.

**PDF başlığı (`brandHeaderHtml`, teklif + imalat föyü + sözleşme, üçü aynı şerit):** `BrandHeader`'a `logo: string | null` eklenir. Logo varsa `.logo` kutusu yerine `<img class="logo-img">`: yükseklik **56px**, en fazla genişlik **180px**, `object-fit: contain`, zemin yok. Firma adı/adres/telefon yanında aynen kalır. Logo yoksa bugünkü baş harf kutusu. `src/documents/` renkleri bu turda değişmez.

## 3. Test

- `parseNum` gibi saf parça yok; test edilecekler: migration v8 (mevcut v6/v7 test desenini izle), store'da logo set/clear + kalıcılık, `brandHeaderHtml` logo var/yok (img etiketi, data URI kaçışsız ama yalnız `data:image/png;base64,` önekli değer kabul edilir — başka önekte baş harfe düşer).
- Picker/manipulator çağrısı ince bir modülde (`src/platform/` ya da mevcut desen neyse) toplanır, testte taklit edilir.

## 4. Kabul (PM, tablette, release APK, üstüne kurulum)

1. Ayarlar → Düzenle → Logo Ekle → galeriden logo → Kaydet: kartta ve sol menüde logo.
2. Saydam PNG logo saydam kalıyor (siyah zemin yok).
3. Kilitli sipariş → Müşteri Teklifi, İmalat Föyü, Sözleşme PDF'leri: başlıkta logo, firma adı yanında.
4. Logoyu Kaldır → üç yer baş harfe döner.
5. Uygulama kapatılıp açılınca logo duruyor.
6. Logo yokken her şey bugünkü gibi (regresyon yok).
- `npx tsc --noEmit` temiz, `npx jest` tamamı geçer.

## 5. Sonuç (2026-10-19, PM, SM-X210 release APK)

- Dev: tsc temiz, jest 70 paket / 1228 test. Paketler `expo-image-picker@~17.0.11`, `expo-image-manipulator@~14.0.8` (`--force`), lockfile yalnız ekleme, `expo-linking` duruyor.
- **Sapma (kabul):** migration **v9** (v8 sözleşme turunda kullanılmıştı).
- **Dev kararı (kabul):** logo sözleşme anlık görüntüsüne girmez, PDF basım anındaki ayardan okunur. İmzalı sözleşme sonradan yeniden basılırsa güncel logo çıkar; imzalanan içerik (maddeler, tutar, imzalar) yine dondurulmuş.
- Tablette 6/6: (1) galeriden seç → kart + sol menüde logo; (2) saydam PNG beyaz zeminde, siyah yok; (3) Müşteri Teklifi ve imzalı Sözleşme PDF başlığında logo, firma adı yanında (föy aynı `brandHeaderHtml`); (4) Logoyu Kaldır onay sorar → kart, menü baş harfe döner; (5) kapat-aç sonrası logo duruyor; (6) logo yokken eski davranış.
- Gözlem (iş açılmadı): Android galeri seçicisi tek seçimde de "Bitti" ister (sistem seçicisi). Android sistem diyaloglarının düğmeleri ve metin imleci teal: Material varsayılan `colorAccent`, bizim kodumuz değil; istenirse config plugin ile lacivert yapılır. PDF vurgu rengi teal (MARKA §3 kararı).
- Test verisi silindi (`pm clear`), tablet sıfır.
