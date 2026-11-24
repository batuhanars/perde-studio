# RAIL İMZA CONTRACT — sol menünün altında "Perde Studio"

**Tarih:** 2026-10-19 · **Durum:** BİTTİ (`e3d6a2b`) · **Karar sahibi:** sahibi ("Perde studio altta olabilir. Sanki copyright havası da verir", 2026-10-19).

Sol menünün tepesi dükkânın kimliği olarak **kalır** (2026-09-15 kararı, `SIPARIS_AKISI_CONTRACT` §5; logo `archive/LOGO_CONTRACT.md`). Bu tur yalnız menünün en altına uygulamanın imzasını ekler. 2026-10-15'te usta adı / "Saha ekibi" bloğu kalkınca o alan boş kaldı.

## 1. İş (`src/screens/shell/AppRail.tsx`)

- Menünün en altında, Yedekleme satırından bağımsız, alta yaslı (`mt-auto` ya da eşdeğeri; mevcut `withBottomInset` alt boşluğu korunur) tek satır metin: **`Perde Studio`**.
- Görünüm: `font-sans-medium`, 12px, renk `RAIL_WHITE.role` (beyazın %60'ı, rail'in mevcut ikincil tonu; yeni renk açılmaz). Sola hizalı, menü öğeleriyle aynı sol kenar.
- Dokunulmaz (düz metin, `Pressable` değil), erişilebilirlik etiketi gerekmez.
- **Yok:** `©` işareti, yıl, sürüm numarası, web adresi, logo görseli. Gerekçe: şirket kurulmadı (telif sahibi adı belirsiz); web adresi/yönlendirme App Store 3.1.3 kuralıyla (CLAUDE.md kural 6) çatışabilir; sürüm için `expo-constants` henüz yok (iOS hazırlık §4 madde 0).
- Bileşen yorumuna bir paragraf: alt imza, bu contract, sahibi kararı.

## 2. Kabul

- `npx tsc --noEmit` temiz, `npx jest` tamamı geçer.
- PM tablette: menünün altında soluk "Perde Studio"; Müşteriler / Kumaş Kataloğu / Ayarlar / Yedekleme yerinde, üst kısım değişmedi; tablet gezinme çubuğu metni örtmüyor.

## 3. Sonuç (2026-10-19, PM, SM-X210 release APK)

- tsc temiz, jest 70 paket / 1228 test. Tablette: menünün altında soluk "Perde Studio", sol kenar menü öğeleriyle hizalı, gezinme çubuğunun üstünde; üst kısım ve menü öğeleri değişmedi.
