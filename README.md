# Perde Studio

Perde dükkânları için tablet uygulaması. Ustanın sahada kağıda aldığı pencere ölçüsünü tablete taşır: ölçüyü girersiniz, pencere çizimi kendiliğinden oluşur; teklif, imalat föyü ve sözleşme hazır çıkar.

[perdestudio.com.tr](https://perdestudio.com.tr)

> **Durum:** Android tablette kapalı test. İlk dükkânda pilot olarak günlük kullanımda, geri bildirimle geliştiriliyor.

## Ne yapıyor?

- **Parametrik pencere çizimi.** Serbest çizim değil: şablon seçilir, sayılar girilir, çizim ölçekli olarak kendiliğinden oluşur. Boş ölçü `?` olarak kalır, uydurulmaz.
- **Müşteri, sipariş ve oda akışı.** Müşteri → sipariş → oda → ürün (tül, fon, stor, plise...) sırasıyla sahada hızlı giriş.
- **Fiyat önerisi.** Kumaş miktarı pile katsayısından, mekanik ölçü m²'den önerilir; usta her satırı düzeltebilir. Katsayılar dükkânın kendi ayarıdır.
- **Belgeler.** Teklif, imalat föyü ve sözleşme PDF olarak üretilir ve paylaşılır.
- **Arşiv ve arama.** Müşteri adı, telefon, sipariş no, oda, ürün ve kumaşa göre Türkçe duyarsız arama; tamamlanan sipariş kilitlenir.
- **Kumaş kataloğu ve firma ayarları.** Logo, firma bilgileri ve katalog dükkâna göre ayarlanır.
- **Yerel veri ve yedek.** Veri cihazda SQLite'ta durur; yedek dosyası alınıp geri yüklenebilir.

## Teknoloji

| Katman | Stack |
|---|---|
| Mobil (`mobile/`) | React Native · Expo · Expo Router · TypeScript · Zustand · NativeWind |
| Çizim | `@shopify/react-native-skia` |
| Veri | `expo-sqlite` (cihazda) |
| Belgeler | `expo-print` (PDF) |
| Web sitesi (`landing/`) | Nuxt (statik üretim) |

## Klasör yapısı

```
mobile/     Tablet uygulaması (React Native + Expo)
landing/    Tanıtım sitesi ve hukuki metinler (Nuxt)
contracts/  Geliştirme turlarının sözleşmeleri ve kararları
```

## Yol haritası

Şu an uygulama tek dükkân için cihazda çalışıyor. Sıradaki büyük adım bulut: hesap ve giriş, yetkilendirme ve birden çok dükkânın kullanabileceği çok kiracılı (multi-tenant) bir yapı.

## Geliştirme

```bash
cd mobile
npm install
npx expo run:android     # geliştirme derlemesi (Skia nedeniyle Expo Go'da çalışmaz)
npm test
```

---

© 2026 Batuhan Arslan. Tüm hakları saklıdır.
