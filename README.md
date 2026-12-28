# Perde Studio

Perde dükkânları için tablet uygulaması ve web paneli. Ustanın sahada kağıda aldığı pencere ölçüsünü tablete taşır: ölçüyü girersiniz, pencere çizimi kendiliğinden oluşur; teklif, imalat föyü ve sözleşme hazır çıkar.

[perdestudio.com.tr](https://perdestudio.com.tr) · [Google Play](https://play.google.com/store/apps/details?id=com.perdestudio.app) · [Panel](https://panel.perdestudio.com.tr)

> **Durum:** Yayında. Android tablet uygulaması Google Play'de, yönetim paneli ve tanıtım sitesi canlı. Pilot dükkândan gelen geri bildirimle geliştirilmeye devam ediyor.

![Tablette ölçü ekranı](landing/public/shots/tablet.webp)

| Müşteri teklifi | İmalat föyü |
|---|---|
| ![Müşteri teklifi](landing/public/shots/teklif-belge.webp) | ![İmalat föyü](landing/public/shots/foy-belge.webp) |

## Ne yapıyor?

- **Parametrik pencere çizimi.** Serbest çizim değil: duvar ve cam parçalarının ölçüleri girilir, çizim ölçekli olarak kendiliğinden oluşur. Boş ölçü `?` olarak kalır, uydurulmaz.
- **Müşteri, sipariş ve oda akışı.** Müşteri → sipariş → oda → ürün (tül, fon, stor, plise...) sırasıyla sahada hızlı giriş.
- **Fiyat önerisi.** Kumaş miktarı pile katsayısından, mekanik ölçü m²'den önerilir; usta her satırı düzeltebilir. Katsayılar dükkânın kendi ayarıdır.
- **Belgeler.** Teklif, imalat föyü ve sözleşme PDF olarak üretilir ve paylaşılır.
- **Arşiv ve arama.** Müşteri adı, telefon, sipariş no, oda, ürün ve kumaşa göre Türkçe duyarsız arama; tamamlanan sipariş kilitlenir.
- **Kumaş kataloğu ve firma ayarları.** Logo, firma bilgileri ve katalog dükkâna göre ayarlanır.
- **İnternetsiz çalışma ve senkron.** Veri önce cihazda SQLite'a yazılır, bağlantı gelince buluta gönderilir. Tablet değişse bile giriş yapınca kayıtlar geri gelir.
- **Yönetim paneli.** Müşteri, sipariş, takvim, ürün takibi, muhasebe ve katalog masaüstünden de yönetilir; telefonda takip için sade bir görünüm ve anlık bildirim vardır; tablet ve panel birbirindeki değişiklikten anında haberdar olur.
- **Çok kiracılı yapı.** Her dükkân yalnız kendi verisini görür. Ayrım PostgreSQL satır düzeyi güvenlik (RLS) ile veritabanında yapılır; dükkân içinde sahip ve çalışan rolleri vardır.

## Teknoloji

| Katman | Stack |
|---|---|
| Mobil (`mobile/`) | React Native · Expo · Expo Router · TypeScript · Zustand · NativeWind |
| Çizim | `@shopify/react-native-skia` |
| Cihazdaki veri | `expo-sqlite` |
| Bulut (`supabase/`) | Supabase · PostgreSQL · RLS · Auth · Realtime |
| Panel (`panel/`) | Vue 3 · Vite · TypeScript · Pinia · Vue Query · Tailwind CSS |
| Ortak kod (`shared/`) | TypeScript; iş kuralları, çizim ve belge üretimi tablet ile panelde ortak |
| Tablette belgeler | `expo-print` (PDF) |
| Web sitesi (`landing/`) | Nuxt (statik üretim) |

## Klasör yapısı

```
mobile/     Tablet uygulaması (React Native + Expo)
panel/      Yönetim paneli (Vue 3)
shared/     Tablet ve panelin ortak iş kuralları, çizim ve belge kodu
supabase/   Veritabanı şeması, RLS politikaları, pgTAP testleri, yedekleme
landing/    Tanıtım sitesi ve hukuki metinler (Nuxt)
contracts/  Geliştirme turlarının sözleşmeleri ve kararları
```

## Geliştirme

```bash
cd mobile
npm install
npx expo run:android     # geliştirme derlemesi (Skia nedeniyle Expo Go'da çalışmaz)
npm test
```

```bash
cd panel
npm install
cp .env.example .env     # VITE_USE_MOCKS=true ile Supabase olmadan çalışır
npm run dev
```

```bash
supabase start           # yerel veritabanı (Docker gerekir)
supabase test db         # şema ve RLS testleri
```

---

© 2026 Batuhan Arslan. Tüm hakları saklıdır. Kod inceleme ve referans için açıktır, açık kaynak değildir; izinsiz kopyalanamaz ve kullanılamaz. Ayrıntı: [LICENSE](LICENSE).
