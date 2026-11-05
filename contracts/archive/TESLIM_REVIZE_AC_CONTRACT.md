# Teslim Revize AC: Tül Toplama Şekli ve Dikey Stor Lazeri — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AA (`ef7d168`), AB (`d557b18`). **Migration yok.** Kod `mobile/` altında.

İki commit: `Teslim AC: tul toplama ...` ve `Teslim AC: dikey stor lazeri ...`. Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dosyaları commit edilmez. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdeci, 2026-11-05: "Toplama deyince böyle değil de görseli toplasın"; dikey storda lazer "yatayda atacakmış". Sahibi 11-05: örnek çizimdeki şekli ve PM önerilerini onayladı. Örnek: `tul_toplama_ornek.py` mantığı bu contract'a işlendi.

## 1. Kök neden
- `tulGather` (`layerDetails.ts`) tam dikdörtgen tülün üstüne yalnız elips koyuyor; şekil değişmiyor.
- `verticalLaser` dikey stor çizgileriyle aynı yönde mantık yürütülerek yazıldı. "Dikey" storun türüdür, lazer şeridi normal stordaki gibi yataydır.

## 2. Tül toplama — KİLİTLİ
1. **Veri ve arayüz değişmez.** Tek tülde var olan seçenek aynen: `gather: 'left' | 'right' | 'both' | null` (Sol, Sağ, Sol + Sağ). Özet metni, fiyat, miktar değişmez. `gather === null` tülün çizimi bire bir bugünkü gibi kalır.
2. **Şekil, bir tül panelinin (kanatsa kendi dilimi) dikdörtgeni içinde:**
   - `left`: tek parça, üst kenar panelin tamamı, dış kenar panelin solu.
   - `right`: `left`in aynası.
   - `both`: iki parça; sol parça panelin sol yarısı, sağ parça sağ yarısının aynası. Üstte ortada birleşirler.
3. **Oranlar, panel genişliğine (`placement.width`) göre, her parça için aynı:**
   - bağ hizası `GATHER_HEIGHT_RATIO`,
   - bağda genişlik `TUL_TIED_WAIST_RATIO = 0.30`,
   - altta genişlik `TUL_TIED_BOTTOM_RATIO = 0.42`.
   Üst ve alt eğri kontrol noktaları fonla aynı kural ve aynı sabitler (`FON_TIED_UPPER_CONTROL_RATIO`, `FON_TIED_LOWER_CONTROL_RATIO`). Tül fona bağlı değildir, fon eni okunmaz.
4. **Tek geometri kaynağı:** `fonOutline`in bağlı şekil kuran kısmı ortak yardımcıya çıkar (dikdörtgen, taraf, bağ eni, alt en verir; `FonOutline` döner). Fonun sonucu bire bir aynı kalır (var olan testler değişmeden geçer). Yeni saf fonksiyon: `tulGatherOutlines(placement): FonOutline[]` (`gather` yoksa boş dizi). Kıvrım çizgileri `fonFoldLines`in karışım hesabından ortak yardımcıyla gelir; aralık `TUL_LINE_SPACING_DP`, parça üst genişliğiyle, en az `FON_FOLD_MIN_COUNT`. Skia ve SVG aynı fonksiyonlardan okur, ikinci hesap yazılmaz. SVG tarafında fon yolu/kıvrım metni tekrar ediyorsa küçük yardımcıya çıkar.
5. **Çizim (toplamalı tül, Skia ve SVG):** düz dikdörtgen dolgu ve dikey çizgiler yerine, her parça için: yol dolgusu `plainFill`, kıvrımlar `tulLine`, yol kenarı `panelEdge` `EDGE_STROKE_DP`, hepsi `CURTAIN_OPACITY` grubunda. Dahil olmayan tülde ek opaklık ve kesikli kenar var olan kuralla, kenar yolunda.
6. **Bağ elipsi:** her parçanın bağ hizasında, dış kenardan bağ genişliği kadar (`rx` = bağ genişliği / 2), var olan `GATHER_RY_DP` ve `GATHER_STROKE_DP`. `TUL_GATHER_WIDTH_RATIO` kalkar.
7. **Kanat ayracı:** toplamalı kanatta `wingDivider` çizilmez (boşlukta çizgi kalmasın). Toplamasız kanatlar bugünkü gibi.
8. **Etiket:** yeri ve metni değişmez. Cam üstünde kalması beklenen sonuçtur.
9. **Dokunma (`productLayerHit`):** toplamalı tül yalnız parçaların üstünde isabet verir (`fonSpanAtY` ile); ortadaki boşluk seçmez. Toplamasız tül dikdörtgen kalır. Çizim sırası değişmez: tül, mekanik ve fonun altında.
10. **Seçim vurgusu:** `WindowFrame` ya da başka bir yer tülün dikdörtgenini kullanıyorsa aynen kalır; davranışı değiştirme, §4'e yaz.
11. **Eski kayıtlar:** veri dönüşmez, Toplama seçili eski tül yeni şekille çizilir. Beklenen sonuçtur.

## 3. Dikey stor lazeri — KİLİTLİ
1. Dikey storda lazer, çıtasız normal stordaki şeridin aynısı olur: `dikey_stor` dalı `storLaser(box, 0)` kullanır (yatay, kutu altından %6 yukarıda, kutu boyunun %18'i).
2. `verticalLaser` ve `LASER_VERTICAL_RATIO` kalkar. Dikey çizgi deseni, orta açılım çizgisi, motor, veri ve metin değişmez. Çizim sırası bugünkü gibi.
3. PDF aynı fonksiyondan alır, ayrı kod yazılmaz.

## 4. Testler
- Üç `gather` değeri: parça sayısı, bağ ve alt genişlikler, `both`ta üstte ortada birleşme, sağ parça aynası; bütün noktalar panelin içinde.
- Kanatlı tülde genişlikler kanat dilimine göre.
- Kıvrım çizgileri parça başına; `svg` ve `Skia` aynı geometriyi kullanır (var olan test kalıbıyla).
- Bağ elipsi: `both`ta iki, tek tarafta bir; panel dışına taşmıyor.
- Dokunma: `both`ta orta boşluk tülü vermez, kumaş verir; `gather: null` tülde orta verir; fon ve tül üst üsteyken sıra korunur.
- `gather: null` tülün draw op'ları ve SVG çıktısı değişmedi.
- Fon testleri (Revize AA) beklentisi değişmeden geçer.
- Dikey stor + lazer: yatay iki çizgi kutu boyunca, %18 şerit; lazer yokken op yok. Stor lazeri değişmedi.

## 5. Dev notları
- **Commit'ler:** `7f5e754` (tül toplama), `dc40e79` (dikey stor lazeri). Push edilmedi.
- **Seçim vurgusu bulgusu:** tül dikdörtgenini kullanan bir seçim vurgusu yok. `WindowFrame`deki `selected` çerçevesi (satır 388) pencerenin kutusunu çizer, katmana bağlı değil; katman dokunması `layersAtPoint` ile `ProductQuickModal` listesini açar, vurgu çizmez. Davranış değişmedi.
- **Geometri:** `fonOutline`in bağlı şekil kuran gövdesi `tiedOutline(rect, side, tied)` oldu (dışa açık); fon aynı oranlarla onu çağırır, fon testleri değişmeden geçti. `FON_TIED_UPPER/LOWER_CONTROL_RATIO` dışa açıldı. `tulGatherOutlines` (`productLayerGeometry.ts`), `tulGatherParts` (yol + kıvrım, `patternGeometry.ts`), kıvrım karışımı `outlineFoldLines` ortak yardımcı. SVG'de `outlineSvgPath` ve `foldsSvgPath` fon ile tül arasında ortak; Skia'da `outlinePath` ve `foldPathOf`.
- **Kanat ayracı:** `wingDivider` `options` okuyor, `gather` dizgesi varsa `null` döner (Pick tipine `options` eklendi).
- **Dokunma:** toplamalı tül, parça yolunun `fonSpanAtY` aralığında isabet verir; üstte iki parçanın birleştiği noktada Bézier başlangıcı dik olduğundan x tam ortada isabet vermeyebilir (bağa doğru ayrılırlar), testte x=195 ve 205 kullanıldı.
- **Değişen test beklentileri:** `layerDetails.test.ts` tül toplama (rx %10 yerine bağ genişliği/2 = panelin %15i, merkez 60/340, kanatta 230/rx 30; konumlar `closeTo` çünkü ikili arama) ve dikey stor lazeri (dikey şerit yerine yatay, stor lazeriyle `toEqual`). Yeni: `tulGatherOutlines`, `tulGatherParts`, `layersAtPoint` toplamalı tül, `wingDivider` toplamalı, SVG toplamalı tül ve dikey stor yatay lazer testleri. `TUL_GATHER_WIDTH_RATIO`, `LASER_VERTICAL_RATIO`, `verticalLaser` kaldırıldı.
- **Doğrulama (dev):** `npx tsc --noEmit` temiz, `npx jest` 113 suite / 1874 test geçti. Emülatör ve görsel doğrulama PM'de.

## 6. PM doğrulaması (emülatör, release APK)
1. Tül Sol, Sağ, Sol + Sağ: tuval ve PDF örnek çizimle uyumlu.
2. Bağlı fon + tül; düz fon + tül: tülün eni fonun altından çıkıyor, 80'lik fonda bağ görünüyor.
3. İki tül, kanatlar ayrı ayrı toplamalı. Mekanik + tül.
4. Dokunma: orta boşluk tülü seçmiyor, kumaş seçiyor.
5. Toplamasız tül değişmedi. Dahil değil anahtarı kesikli çiziyor.
6. Dikey stor + lazer yatay şerit; tuval ve PDF. Orta açılımlıda da okunuyor.
7. Force-stop sonrası aynı çizim.
