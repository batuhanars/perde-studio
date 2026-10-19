# MARKA CONTRACT — Perde Studio adı, simgesi, renkleri

**Tarih:** 2026-10-19 · **Durum:** BİTTİ (M1 `109dc02`, M2 `553bdfa`) · **Karar sahibi:** sahibi (2026-10-19: "Uygulamanın simgesini bizim simge ile değiştir. Adını da Perde Studio yap. Uygulama içi renkleri de logoya göre düzenleyebilirsin.")

Kaynak logo: `%USERPROFILE%\OneDrive\Belgeler\Picsart_26-10-19_13-50-30-055.png` (1024×1024 RGBA, saydam zemin, yuvarlak rozet; opak alan x 124–899, y 120–908).

> CLAUDE.md kural 8 ("yeni tasarım turu açma, göz kararı değer çıkarma") bu tur için **sahibi tarafından** gevşetildi: renkler logodan geliyor. Göz kararı yine yok, değerler aşağıda **ölçüldü** (pngjs ile piksel ortalaması, ±14 RGB mesafe kümesi) ya da formülle türetildi.

## 1. Ölçülen logo renkleri

| Ad | Hex | Not |
|---|---|---|
| Lacivert | `#16304E` | yazı, perde, iç halka |
| Altın | `#C7A872` | dış halka, pencere, makara |
| Krem | `#F6F5F0` | rozet zemini |

## 2. Tur M1 — ad + simge (önce bu, ayrı commit)

1. Kaynak logo `assets/brand/logo.png` olarak depoya kopyalanır (tek kaynak).
2. Simge dosyaları **betikle** üretilir, elle değil: `scripts/generate-icons.js` (node + `pngjs`, zaten `node_modules`'ta; yeni paket yok). Çıktılar mevcut dosyaların yerine yazılır:
   - `assets/icon.png` — 1024×1024, **opak** (alfa yok, App Store saydam simgeyi reddeder). Zemin krem `#F6F5F0`, rozet ortada, çapı kenarın **%92**'si.
   - `assets/android-icon-foreground.png` — 1024×1024, saydam zemin, rozet çapı kenarın **%62**'si (Android uyarlanır simge güvenli alanı merkezdeki %66'lık daire; rozet kırpılmasın).
   - `assets/android-icon-background.png` — 1024×1024 düz krem `#F6F5F0`.
   - `assets/android-icon-monochrome.png` — 1024×1024, foreground ile aynı yerleşim; logonun lacivert pikselleri (`#16304E`'ye RGB mesafesi < 60) beyaz opak, gerisi saydam.
   - `assets/splash-icon.png` — rozet, saydam zemin, mevcut dosyanın boyutunda.
   - `assets/favicon.png` — mevcut boyutunda, opak krem zemin.
3. `app.json`: `expo.name` → `"Perde Studio"`, `android.adaptiveIcon.backgroundColor` → `"#F6F5F0"`. Splash arka plan rengi tanımlıysa krem.
4. **Değişmeyenler (veri güvenliği):** `slug`, `scheme`, `android.package`, `ios.bundleIdentifier` **değişmez**. Değişirse tablette ayrı uygulama olur, perdecinin SQLite verisi eskisinde kalır.
5. Uygulama içinde "Perde" uygulama adı olarak geçiyorsa (`grep`) "Perde Studio" olur. Perdecinin firma adı (Ayarlar'dan gelen) ve ürün terimleri dokunulmaz.

## 3. Tur M2 — renkler (ayrı commit)

**İlke:** marka rengi = lacivert. **Altın etkileşim rengi olarak kullanılmaz** — eksik ölçü kehribar seti (`eksik-*`, `#E79B23` ailesi) uygulamanın en kritik sinyali (kural 1, `?`), altın düğme/vurgu onunla karışır. Altın bu turda hiçbir token'a girmez.

`tailwind.config.js` eşlemesi (teal → lacivert; ara tonlar lacivertin beyazla karışımı, `mix(navy, white, t)`):

| Token | Eski | Yeni | Türetme |
|---|---|---|---|
| `primary.DEFAULT` | `#0E7C73` | `#16304E` | ölçülen |
| `primary.dark` | `#0B5D56` | `#11243B` | navy × 0,75 |
| `primary.light` | `#EAF4F3` | `#ECEEF1` | t = 0,08 |
| `primary.border` | `#BCDCD8` | `#C5CBD3` | t = 0,25 |
| `add.border` | `#9CBDB9` | `#A2ACB8` | t = 0,40 |
| `add.bg` | `#F1F8F7` | `#F1F3F4` | t = 0,06 |
| `chip-accent` | `#7FB6B0` | `#8B98A7` | t = 0,50 |

- Kodda token yerine yazılmış teal hex'leri (`0E7C73`, `0B5D56`, `EAF4F3`, `BCDCD8`, `9CBDB9`, `F1F8F7`, `7FB6B0` — `src/theme/skiaColors.ts`, `src/theme/chipColors.ts` ve 2026-10-19'da ~10 ekran dosyası) aynı tabloya göre değişir. Skia tuvali dahil.
- **Değişmeyenler:** `eksik-*`, `danger`, ürün rozetleri (`tul`/`fon`/`stor`/`plise`/`kornis` — kategorik renk, marka değil), nötrler (`text`, `surface`, `line`, `canvas`, `page`, `overlay`), `src/documents/` (PDF müşteriye perdecinin firmasıyla gider, bizim marka rengimiz basılmaz).
- `primary` üzerinde beyaz metin kontrastı lacivertte artar; ayrı iş yok.

## 4. Kabul

- `npx tsc --noEmit` temiz, `npx jest` tamamı geçiyor (renk değeri sabitleyen test varsa yeni değere güncellenir, test silinmez).
- PM tabletinde: başlatıcıda "Perde Studio" + rozet simgesi; mevcut müşteri/sipariş verisi duruyor; ölçü ekranı, müşteri listesi, Sipariş Özeti, Ayarlar ekranlarında teal kalmadı, eksik ölçü `?` kehribar kalıyor.
- **Tablette kaldır-kur yapılmaz, veri temizlenmez.** Kurulum üstüne kurulumdur.

## 5. Sonuç (2026-10-19, PM, SM-X210 release APK, üstüne kurulum)

- tsc temiz, jest 68 paket / 1203 test geçti (dev, her iki commit öncesi).
- Başlatıcıda "Perde Studio" + rozet simgesi. Sahibi simgeye baktı, yazıyı okunur buldu ve kabul etti.
- Müşteriler, müşteri detayı, Kumaş Kataloğu, Ayarlar, ölçü ekranı (pencere seçili + sağ panel): teal kalmadı, `?` kehribar ayrışıyor. Sahibi renkleri onayladı.
- Dev'in contract dışı tek değişikliği: `WindowFrame.tsx` seçim dolgusu `rgba(14,124,115,.05)` → `rgba(22,48,78,.05)`. Kabul edildi.
- Bilinçli bırakılan: `FabricTable.tsx` "mt" birim rozeti teal (kategorik rozet, `stor` gibi), `src/documents/` (PDF).
