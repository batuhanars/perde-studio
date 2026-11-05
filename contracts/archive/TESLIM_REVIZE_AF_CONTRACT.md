# Teslim Revize AF: Doğrulama Kusurları — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AD. **Migration yok.** Kod `mobile/` altında. Veri ve metin değişmez.

Dört commit, her biri bir madde (`Teslim AF: ...`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru; dosyanın var olan satır sonunu değiştirme. Contract dosyaları commit edilmez. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: AA–AD emülatör doğrulaması, sahibi 11-05 "düzeltilmesi gerekenleri düzelt".

## 1. Dikey stor yazısı lazer şeridine binmesin
Kusur: kısa kutuda dikey `DİKEY STOR` yazısı yatay lazer şeridinin üstüne biniyor (iki satırlı pencerede görüldü).
1. Lazerli `dikey_stor` kutusunda etiket, kutunun lazer şeridi üstünde kalan kısmına yerleşir ve o kısımda ortalanır. Şeridin üstü `storLaser(box, 0)` ile aynı oranlardan okunur, sayı ikinci kez yazılmaz.
2. Yazı o kısma sığmıyorsa var olan sığma kuralı geçerlidir (ölçü düşer, ad kalır; ad da sığmıyorsa bugünkü gibi davranır). Şeridin üstüne çıkılmaz.
3. Lazersiz dikey stor, stor ve diğer tipler değişmez. Tuval ve PDF aynı yerleşimi kullanır.

## 2. Toplamalı tül belirgin olsun
Kusur: kenar ve kıvrımlar `CURTAIN_OPACITY` içinde `#C6D0D1`; örnek çizime göre çok soluk.
1. Yeni renk anahtarları, `SKIA_COLORS` ve `DOC_COLORS` ikisinde bire bir: `tulGatherEdge: '#7C8B8D'`, `tulGatherFold: '#A9B4B6'` (PM değeri, emülatörde bakılır).
2. Toplamalı tülde kenar ve kıvrımlar opaklık grubunun DIŞINDA, tam opak çizilir. Dolgu opaklık grubunda kalır. Kalınlıklar aynı.
3. Toplamasız tül bire bir aynı kalır. Dahil değil davranışı aynı.

## 3. PDF'te cam çizgisi tek renk görünsün
Kusur: yarı saydam tül dolgusu altında cam kutusu ve gövde alt çizgisi gri, ortadaki boşlukta siyah görünüyor.
1. Yalnız SVG'de (`sketchLayersSvg`) toplamalı tül dolgu çizmez: kenar ve kıvrımlar kalır. Tuval değişmez, toplamasız tül değişmez.

## 4. SIĞDIR taşınmış pencereyi de sığdırsın
Kusur: `windowsContentSize` kökeni `(0,0)` varsayıyor; pencere yukarı ya da sola taşınmışsa (`canvasPosition` negatif) SIĞDIR onu tuvale getirmiyor. PM 11-05'te iki kez gördü: tek seferlik kaymada ve eski #7'de (ikincisinde neden kesin değil, dev doğrular).
1. `fit`, pencerelerin gerçek sınır kutusunu kullanır: en küçük ve en büyük x/y, padding dahil. Ölçek kuralı aynı (`Math.min(1, ...)`, `MIN_SCALE`). İçerik görüntü alanına ortalanır, negatif köken düşülür.
2. Bütün pencereleri `x ≥ 0, y = 0` olan tek pencerede sonuç bugünkü ile aynı kalır (testle bağlanır). `canvasPosition` verisi değişmez.
3. #7 türü durumda neden başkaysa (çok satırlı pencerede `windowFrameHeight` çizimden küçükse): dur, bulguyu raporla, düzeltme yazma.
4. `useCanvasViewport` jest kararı ve taşıma yolu değişmez. Tek seferlik kaymanın kök nedeni bu turun işi değildir, koda varsayımla dokunulmaz.

## 5. Testler
- Lazerli dikey stor etiketi: şerit üstünde, ortada; sığmayan kutu; lazersiz değişmedi.
- Renk anahtarları iki tabloda eşit (var olan test kalıbı). Toplamalı tül: kenar ve kıvrım opaklık grubu dışında; toplamasız SVG çıktısı değişmedi.
- SVG toplamalı tülde dolgulu `path` yok.
- `fit` sınır kutusu: negatif y, negatif x, iki pencere; `(0,0)` tek pencerede eski sonuç.

## 6. Dev notları
- AF/1: `labelRegionPlacement` (layerDetails.ts) lazerli dikey storda placement yüksekliğini şerit üstüne kısaltır; `storLaser` ile ortak `storLaserStrip` oranları okur. Tuval (etiket, not işareti) ve PDF yalnız etiket hesaplarında bu kısaltılmış placement'ı kullanır. Sığma kuralı değişmedi: bölgeye dikey de sığmıyorsa etiket gizlenir. Yatay tek satır etiket mevcut kuralla yükseklik denetlemez (çok kısa bölgede yatay etiket şeride yaklaşabilir), kural değiştirilmedi.
- AF/2: `tulGatherEdge` / `tulGatherFold` iki tabloda; tuval ve SVG'de kenar+kıvrım opaklık grubu dışında. Dahil değil davranışı (kesikli kenar) aynı.
- AF/3: SVG toplamalı tülde dolgu yok, opaklık grubu da yok (içinde başka şey kalmıyor).
- AF/4: `windowsContentBounds` (sınır kutusu, kök (0,0) korunur: `min(0, minX × boxWidth)`), `fitTransform` (viewportMath.ts) saf ve testli; `fit` bunu çağırır. `windowsContentSize` bounds'tan türer. #7 türü durumun nedeni statik incelemede bulunamadı: `windowFrameHeight` ile çizilen çerçeve aynı kaynaktan (CanvasContent ve WindowFrame), bu turda düzeltme yazılmadı; emülatörde ölçülmeli.

## 7. PM doğrulaması (emülatör, release APK)
1. Dikey stor + zebra aynı pencerede: yazı şeridin üstünde; tuval ve PDF.
2. Tül Sol, Sağ, Sol + Sağ: kenar ve kıvrımlar okunuyor; fon ve mekanik altında bozulmuyor. Toplamasız tül aynı.
3. PDF: cam kutusu ve gövde çizgisi tek renk.
4. Pencereyi yukarı sürükle, SIĞDIR: pencere tamamen görünür. Eski #7'de SIĞDIR.
