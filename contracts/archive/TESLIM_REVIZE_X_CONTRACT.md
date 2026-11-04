# Teslim Revize X: Alt Navigasyon Boşluğu — Contract

**Tarih:** 2026-11-04 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize W. **Migration yok.** Kod `mobile/` altında.

Tek commit (`Teslim X: ...`). Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru.

Kaynak: sahibi, 2026-11-04: "Tablolar sistem navigasyonunun altında kalıyor"; "değiyor, boşluk verilemez mi, bitişik görünmesin".
Yeniden üretim (PM, emülatör, üç tuşlu navigasyon): müşteri detayında 9 sipariş, kaydırma sonunda son satır çubuğun altında kesiliyor.

## 1. Kök neden
`edgeToEdgeEnabled=true`: uygulama çubuğun altına uzanıyor. Sol menülü ekranlar (`AppShell` altındaki Müşteriler, Müşteri Detayı, Katalog, Arşiv, Ayarlar) alt payı hiç uygulamıyor. Özet ve Sözleşme uyguluyor ama yalnız kaydırma içeriğinin sonuna; kaydırırken içerik çubuğa kadar iniyor.

## 2. Kararlar — KİLİTLİ
1. `src/theme/layout.ts`: yeni sabit `SCREEN_BOTTOM_GAP = 16` (dp, açıklamalı). Çubukla içerik arasındaki sabit boşluktur.
2. **`AppShell`:** içerik kapsayıcısına (`bg-surface` olan) `paddingBottom: withBottomInset(SCREEN_BOTTOM_GAP, useSafeAreaInsets().bottom)`. Rail bu payı almaz, dibe kadar uzanmaya devam eder; `AppRail`'e dokunulmaz.
3. **Her ekrana ayrı yama yazılmaz.** `AppShell` altındaki ekranlarda inset kodu eklenmez. Var olan tasarım boşluklarına (`pb-6`, `pb-8`, `py-[22px]`) dokunulmaz.
4. **`OrderSummaryScreen` ve `ContractScreen`:** kök `View`e aynı `paddingBottom`. `contentContainerStyle` içindeki `bottomPadding` kaldırılır ya da yalnız tasarım payı kalır, inset iki kez eklenmez. Hem geniş hem dar yerleşim kolu güncellenir. Zemin rengi (`bg-page`) boşluğu doldurmaya devam eder.
5. Ölçü ekranı değişmez (kendi öğeleri inset alıyor). `DocumentPreviewModal` değişmez. Modallara dokunulmaz.
6. `withBottomInset` için test dosyası varsa `SCREEN_BOTTOM_GAP` ile bir durum eklenir; yoksa yeni test yazılmaz.

## 3. Dev notları
`SCREEN_BOTTOM_GAP = 16` eklendi; `AppShell` içerik kapsayıcısı, `OrderSummaryScreen` ve `ContractScreen` kökü `withBottomInset(SCREEN_BOTTOM_GAP, insets.bottom)` alıyor. İki ekranda `bottomPadding` artık sabit 24 (yalnız tasarım payı, inset kökte; iki kez eklenmiyor). `layout.test.ts`e bir durum eklendi. Sapma yok.

## 4. PM doğrulaması (emülatör, release APK, üç tuşlu ve hareketli navigasyon)
1. Müşteri detayında uzun listede son satır tam görünür, altında boşluk var; kaydırırken satır çubuğa değmez.
2. Müşteri listesi, Arşiv, Katalog tablosu, Türler, Ayarlar: tablo çubuğa bitişik değil.
3. Özet ve Sözleşme: kaydırma ve dip aynı.
4. Rail dibe uzanıyor, rozet yerinde.

## 5. PM sonucu (2026-11-04, emülatör, release APK, kod 8 / 1.0.7)
Görüldü: üç tuşlu (56 dp) ve hareketli navigasyonda müşteri detayında 9 siparişle kaydırma sonu: son satır tam, altında boşluk. Katalog Mekanik tablosu, Özet dibi: çubuğa bitişik değil, rail dibe uzanıyor. Özette "Ahsap 25 mm · 2,00 m² × 900" görüldü (Revize V açığı kapandı).
Bakılmadı: Arşiv, müşteri listesi ve Sözleşme'nin dibi (uzun veri yok; aynı kapsayıcı veya aynı kod). Dar ekran kolu.
Ek ölçüm: Play sürüm 4'ün şeması v12. v12 satırlı DB'den v19'a geçici jest zinciri: satır sayıları aynı, FK temiz, `loadAll` çalışıyor. Cihazda v12'den geçiş yapılmadı; imzalı eski sözleşme bu zincirde yoktu.
