# Marka Rozeti: Sol Menü + Boş Ekranlar — Contract

**Tarih:** 2026-10-22 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize I (`f058df6`). **Migration yok.** Kod `mobile/` altında.

Her iş ayrı commit (`Rozet R1: ...`, `Rozet R2: ...`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz.** Satır sonlarını koru.

Kaynak: sahibi kararı (2026-10-22), PM taslağı üzerinden onaylandı. Taslak görselleri: PM scratchpad `mock/taslak-liste.png`, `mock/taslak-bos-arama.png`.

## 1. Ne var, ne yok
**Var:** R1 sol menünün (`src/screens/shell/AppRail.tsx`) altında **renkli** Perde Studio rozeti · R2 boş ekranlarda soluk rozet silueti (filigran).
**Yok:** veri olan ekranların arka planına filigran · PDF'lere rozet (belgelerde perdecinin markası kalır) · rozete dokunma eylemi · yeni renk token'ı · rozetin altında ayrı "Perde Studio" yazısı (rozetin kendi yazısı var; PM kararı, sahibi isterse eklenir).

## 2. Kararlar — KİLİTLİ

### R1 · Sol menü rozeti (belirgin)
- Görsel: `assets/brand/logo.png` (1024 kare, renkli rozet, şeffaf zemin), **olduğu gibi, tam opak** (sahibi: "silik olmasın, belirgin olsun").
- Yer: sol menünün en altı, yatayda ortalı; menü öğelerinin altında kalan boşluğa oturur, öğeleri itmez. Kısa ekranda öğelerle çakışacaksa rozet küçülür ya da gizlenir; menü öğeleri asla kesilmez/kaymaz.
- Boyut oranla (kural 7): menü genişliğinin ~%44'ü (taslakta 396 px menüde 176 px), alt boşluk ~menü genişliğinin %8'i. Sabit piksel yok; `theme/layout.ts`'e oran sabiti.
- Erişilebilirlik: süs görseli (`accessible={false}` / ekran okuyucuya kapalı).

### R2 · Boş ekran filigranı (soluk)
- Görsel: `assets/android-icon-monochrome.png` (tek renk rozet silueti), uygulamanın koyu metin/lacivert rengiyle boyanır (`tintColor`, mevcut token), opaklık **%7**.
- Yer: boş ekran içeriğinin ortası; mevcut boş ekran metni silüetin **altına**, ortalı (metin değişmez). Boyut oranla: içerik alanı kısa kenarının ~%25'i.
- Hangi ekranlar: müşteri listesi boş ve arama sonucu boş (`CustomersScreen` / `EmptyCustomersState`), Arşiv boş ve arama boş (`ArchiveScreen`), boş tuval (`EmptyCanvasState`, pencere yokken; mevcut "Pencere Ekle" çağrısı varsa o düzen bozulmaz, silüet arkasında/üstünde ortalı, dokunmayı engellemez: `pointerEvents="none"`). Kumaş kataloğu boş durumu varsa aynı bileşenle.
- Tek bileşen: `src/components/shared/BrandWatermark.tsx` (boyut prop'u oran), boş ekranlar onu kullanır; kopya yok.
- Veri gelince filigran kaybolur (yalnız boş durum bileşeninde yaşar).

## 3. PM doğrulaması (emülatör, release)
- R1: Müşteriler, Katalog, Arşiv, Ayarlar ekranlarında sol menünün altında renkli rozet, net; öğelerle çakışma yok. Ölçü ekranında sol menü yoksa gösterilmez (mevcut yerleşim neyse).
- R2: arama "zzzz" → silüet + "Bu aramayla eşleşen kayıt yok." ortalı; boş Arşiv; yeni siparişte boş tuval, "Pencere Ekle" çalışıyor.
- Ekran görüntüleri sahibine gösterilir, onaydan sonra push.

## 4. Dev notları
- R1 ve R2'nin ortak oran sabitleri (`BRAND_BADGE`) ve `watermarkSize` tek seferde `theme/layout.ts`'e yazıldı; bu yüzden R1 commit'i R2'nin sabitlerini de taşıyor (R2 yalnız tüketici).
- Rail rozeti: menü kökünün genişliği ve öğelerin altındaki `flex-1` boşluğun yüksekliği `onLayout` ile ölçülür; `railBadgeSize` tam boyu (%44), yer yetmezse kalan yüksekliğe küçültülmüş boyu (alt boşluk %8 düşülerek), %24'ün altına inecekse `null` (gizli) döndürür. Rozet yalnız bu boşluğa oturur, menü öğelerini itmez. Alt boşluk rail'in mevcut alt padding'inin (20 + inset) ÜSTÜNE eklenir.
- Silüet rengi `primary-dark` token'ının hex'i (`#11243B`) inline `tintColor`: NativeWind sınıfıyla tint verilemiyor.
- Filigran `BrandWatermark` tek bileşen ve boş ekranın KÖK kapsayıcısı (silüet üstte, çocuklar altında ortalı); `onLayout` iletilir (EmptyCanvasState'in ölçümü bozulmadı). Silüet `pointerEvents="none"` sarmalayıcıda, `accessible={false}`.
- Arama sonucu boş: `SearchResultsList` `result.isEmpty` iken listeyi değil filigranlı boş durumu çizer (Müşteriler ve Arşiv ikisi de bu bileşeni kullanır). FlatList içindeki eski `'empty'` öğesi artık erişilmez ama `CustomersListItem` tipinde duruyor (en az müdahale; istenirse ayrı turda kaldırılır).
- Filigranlı ekranlar: müşteri listesi boş, müşteri araması boş, Arşiv boş + arama boş, boş tuval ("Oda Ekle" altında kalır), kumaş kataloğu boş durumu. Boş mesaj metinleri değişmedi.


## 5. PM doğrulaması sonucu (2026-10-22, emülatör, release `b72809c`)
tsc temiz, jest 1437/1437. R1: renkli rozet sol menünün altında, 171 px / 396 px menü (%43), yatayda tam ortalı; menü öğeleriyle çakışma yok (Müşteriler, Arşiv). R2: boş arama, boş Arşiv, boş tuval (yeni sipariş, "Oda Ekle" çalışıyor) ortada %7 silüet + mesaj altında; veri olan listede silüet yok. R3/R4 düzeltmeleri: görseller görünür sınıra kırpıldı (`badge.png` 793², PM alfa>20 eşiğiyle yeniden kırptı), boyut dış genişliğe göre. Sahibi ekran görüntülerini onayladı ("mühür gibi"), ayrı yazının kaldırılması da onaylandı. Sürüm 3 / 1.0.2 ile Play'e.

## 6. R5 · Sol menüde firma adı sarsın (2026-10-22 ek, sahibi)
Sol menü başlığındaki firma adı (`AppRail.tsx`, `settings.shopName`) bugün `numberOfLines={1}` ile "…" kesiliyor. Menü genişliği **değişmez**.
- Ad **en çok 2 satıra** sarar; yazı küçültülmez (R5b: Android `minimumFontScale`'i yok sayar, `adjustsFontSizeToFit` kutuya göre ~%50'ye düşürüyordu), font 17 bold kalır; iki satıra da sığmazsa 2. satırda "…" ile kesilir. Ad kutusu yükseklikçe sınırlı değil, `minHeight` = logo yuvası (tek satır ortalı kalır).
- Baş harf kutusu ("TP") ilk satırla üstten hizalı (bugün dikey ortalı ise ilk satıra hizalanır; tek satırlık adda görünüm bugünküyle aynı).
- Firma adı yokken ("Firma adı girilmedi") metni aynen.
- Rozetin boş alan hesabı (R1) başlık uzayınca kendiliğinden işler; ek iş yok.
- PM doğrulaması: Ayarlar'da firma adı "Örnek Perde ve Ev Tekstili Dekorasyon Ltd." → menüde iki satır, kesilme yok; tek kelimelik ad bugünkü gibi; rozet menü öğeleriyle çakışmıyor.

### 6a. R5 PM doğrulaması (2026-10-22, emülatör, release `e60504b`)
tsc temiz, jest 1437/1437. İlk deneme (`99626b7`, adjustsFontSizeToFit) Android'de yazıyı ~%50'ye küçülttü → R5b. Son hâl: "Ornek Perde ve Ev Tekstili Dekorasyon Ltd." → iki satır, 17 punto kalın, "Ornek Perde / ve Ev Tekstil…"; "Test Perde" tek satır, TP kutusuyla ortalı, bugünkü gibi; rozet menü öğeleriyle çakışmıyor. Sürüm 3 AAB'sine (20:06) GİRMEDİ, sonraki sürüme.
