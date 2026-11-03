# Teslim Revize M: Çizimler ve Orta Fon — Contract

**Tarih:** 2026-11-03 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize L. **Migration yok** (v15 `fon.segment_id`e izin veriyor). Kod `mobile/` altında.

Her iş ayrı commit (`Teslim M1: ...` …). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, sürüm artırmaz.** Satır sonlarını koru. Kod İngilizce, arayüz metni tam Türkçe. Kural 7: ölçüler oran ya da dp sabiti, tuval ölçeğine göre; PDF aynı kuralla (`SKETCH_SCALE`).

Kaynak: vault `perde-app-gorusme-2026-11-03-usta.md` §Çizimler. Dört turun sonuncusu. **İlke:** ilk sürüm, perdeciye gösterilip revize edilecek; görünümü aşağıdaki değerlerle yap, kusursuzlaştırma.

## 1. Ne var, ne yok
**Var:** M1 ortak çizim tarifi · M2 mekanik desenleri · M3 motor, zincir, kurdele, lazer, çıta · M4 plise türleri · M5 fon rengi, süsler, toplama · M6 fon sınırı ve orta fon · M7 küçük metinler.
**Yok:** yeni seçenek · yeni tablo · yuvarlama ya da minimum kuralı.

## 2. Kararlar — KİLİTLİ

### M1 · Ortak çizim tarifi
Yirmiye yakın yeni çizim iki kez yazılmayacak.
1. Yeni `src/drawing/layerDetails.ts` (saf, RN ve Skia import etmez): `layerDetailOps(placement, body): DrawOp[]`.
   ```ts
   type DetailColor = 'slat' | 'laser' | 'motor' | 'ribbon' | 'trim' | 'pattern' | 'patternFill' | 'frame';
   type DrawOp =
     | { op: 'line'; p1: Point; p2: Point; color: DetailColor; width: number }
     | { op: 'polyline'; points: Point[]; color: DetailColor; width: number }
     | { op: 'rect'; x: number; y: number; width: number; height: number; fill?: DetailColor; stroke?: DetailColor; strokeWidth?: number; radius?: number }
     | { op: 'circle'; center: Point; radius: number; fill?: DetailColor; stroke?: DetailColor; strokeWidth?: number }
     | { op: 'ellipse'; center: Point; rx: number; ry: number; stroke: DetailColor; strokeWidth: number };
   ```
2. Skia (`ProductLayerShapes`) ve SVG (`sketchLayersSvg`) birer küçük çevirici yazar (`DetailOps` / `detailOpsSvg`), katman detayını yalnız buradan çizer. Yeni çizim geometrisi bu dosyada, testi burada; çiziciye şekil yazılmaz.
3. Renkler: `theme/skiaColors.ts` ve `documents/documentColors.ts`te aynı anahtarlar. `slat` hardal `#B7791F`; `laser` `#8B3A62`; `motor` `#16304E`; `ribbon` `#6B4F2A`; `trim` `#8B3A62`; `pattern` mevcut panel kenar rengi; `patternFill` mevcut dolgu; `frame` mevcut çerçeve.
4. Yerleşim girdisi: `LayerPlacement`a `options` ve `pairPart`; `SketchLayer`, `PlacementSource`, `document.ts` de taşır. Çizimler `included: false`te mevcut soluk kural altında.

### M2 · Mekanik desenleri
`box` kutunun içinde, kenarlar hariç:
- **Jaluzi:** mevcut sık çizgi (kutu yüksekliğinin %10'u).
- **Stor:** seyrek ince yatay, %20 aralık.
- **Zebra:** 5 eşit dolu bant (`patternFill` koyu), aralarda eşit boşluk: bant yüksekliği = kutu / (2 × 5 + 1). Üstten bir boşlukla başlar.
- **Dikey Stor:** dikey çizgi, `TUL_LINE_SPACING_DP`; `opening: 'center'` ise ortada kalın dikey çizgi (`frame`, `BOX_STROKE_DP`).
- **Tül Stor:** `tul` bölmesi tül deseni (dikey çizgi, açık dolgu); `stor` bölmesi dolgusuz, stor deseni + kenar. İkisi aynı kutuda, stor üstte; sonuç üst üste binmiş görünür.
- **Duvar Kağıdı:** gövdede 16 dp aralıkla 1,5 dp yarıçaplı nokta ızgarası (`pattern`), mevcut dolgu üstünde.
- Plise taraması aynen.

### M3 · Motor, zincir, kurdele, lazer, çıta
- **Motor silindiri:** `drive.kind` `motor` ya da `automation`, `side` dolu: kutunun üstünde, seçilen köşeye yaslı yuvarlak köşeli dikdörtgen. Genişlik kutunun %40'ı (en az 22 dp, kutudan büyük olmaz), yükseklik 9 dp, köşe 4,5 dp, `motor` dolgu; ucunda dikey ayraç çizgi. `side` boşsa çizilmez.
- **Redüktör:** `side` dolu ise mevcut zincir şekli o tarafta. Tek kaynak `drawnChainSide(layer)`: manuel ya da seçimsiz → `chainSide`; reducer → `drive.side`; motor, otomasyon → `null`; plise → `null`. `effectiveChainSide` belgedeki "Zincir" yazısı için aynen kalır, redüktör metni `optionsSummary`de.
- **Tül stor zincirleri:** iki bölme aynı tarafta seçiliyse `stor` zinciri 3 × `CHAIN_INSET_DP` içeride, görünür iki zincir.
- **Kurdele:** kutunun %33 ve %67 hizasında, tam yükseklikte iki dikey çizgi, 3 dp, `ribbon`.
- **Çıta (stor):** `slatCount` n ≥ 1: `y_k = bottom − k × height / n` (k = 0 … n − 1), `k = 0` kutunun alt kenarından 1,5 dp içeride. 3 dp, `slat`. n çok büyükse hepsi çizilir, sınır yok.
- **Lazer (stor):** kutu boyunca yatay şerit, `X` çarpılarla dolu. Yer: en az 2 çıta varsa en alttaki iki çıtanın arası (yüksekliği aralıkla sınırlı, en çok kutunun %20'si, ortalı); yoksa altta, alt kenardan %6 yukarıda, kutunun %18'i kadar. Çarpı aralığı şerit yüksekliği kadar, `laser`, 1 dp; şeridin üst ve alt çizgisi.
- **Lazer (dikey stor):** sağ kenarda kutunun %18'i genişlikte dikey şerit, aynı çarpılar.

### M4 · Plise türleri
Tarama üstüne, `frame` renginde:
- **Vidalı:** dört köşede 2,5 dp yarıçaplı dolu daire, köşeden 5 dp içeride.
- **Yapışkanlı:** üstte ve altta kutunun %10'u yüksekliğinde şerit (çerçeve), içinde tek dalgalı polyline.
- **Slim:** üst ve alt kenarda 4 dp kalın çizgi.
- **Çiftli Sistem:** mevcut iki yarı.
- **Kancalı:** üst iki köşede, kutunun üstünden 6 dp yukarı taşan küçük kanca: 5 noktalı polyline, 1,5 dp. Kutu gövdeyi aşarsa kırpılır, sorun değil.
- **Portray:** kutunun %12 içinde ikinci dikdörtgen, 1,5 dp kenar.
Çiftli pliste tür tek, türlerin süsü yok.

### M5 · Fon rengi, süsler, toplama
1. **Renk:** `options.color` doluysa fon dolgusu ve kıvrım çizgileri o hex, opaklık aynı. Çizici `fonFill` yerine bunu kullanır. Boşsa bugünkü renk.
2. **Kenar:** `fonEdge(outline, side, steps)`: fonun SOL ya da SAĞ kenarının nokta dizisi ve panele göre dışa bakan birim normal. Bir kenar düz, öteki Bézier; yön hangi kenar olduğundan türer. Süsün `Sol`/`Sağ`ı ekrandaki sol/sağ kenardır.
3. **Saçak:** kenar boyunca 7 dp aralıkla dışa 6 dp kısa çizgi, 1 dp, `trim`.
4. **Bulyon:** kenar boyunca 10 dp aralıkla, kenardan dışa 3 dp merkezli, 2,5 dp yarıçaplı dolu daire, `trim`.
5. **Bordür:** kenardan içe 5 dp kaydırılmış polyline, 5 dp kalın, `trim`.
6. Dış yön gövde dışına çıkıyorsa (fon gövde kenarına yaslı ve kenar o tarafta) saçak ve bulyon içe çizilir: kesilmesin.
7. **Toplama (fon):** `gather: true`: yüksekliğin %62'sinde, `fonSpanAtY` genişliğinde, panel ortasında elips; `ry` 4 dp, 2 dp, `frame`.
8. **Toplama (tül):** `left`, `right`, `both`: yüksekliğin %62'sinde, panelin o kenarından genişliğin %10'u içeride, `rx` genişliğin %10'u, `ry` 4 dp. Kanatlı tülde her kanat kendi kenarında.

### M6 · Fon sınırı ve orta fon
1. `FonLayer.segmentId: string | null`; `null` = pencere kenarı (bugünkü). `rows.ts` yazar ve okur.
2. `availableFonSides` kalkar. Fon hep eklenebilir; Sol, Sağ, Sol + Sağ her zaman etkin.
3. **Orta:** `innerWalls(segments)`: ilk ve son parça dışındaki `wall` parçalar. Yoksa düğme yok; biri varsa **"Orta"**, birden çoksa **"Orta 1"**, **"Orta 2"**. Seçilince tek eylemde iki fon: `side: 'right'` duvarın ortasına yaslı sola açılır, `side: 'left'` duvarın ortasına yaslı sağa açılır, ikisi `segmentId` duvar. Geri al tek adım. `addFonPair(windowId, segmentId?)`.
4. **Yerleşim:** kökü `segmentId` varsa duvar parçasının çizilen orta x'i, yoksa gövde kenarı. Panel genişliği bugünkü `fonPanelWidthRatio`; gövdeyi aşarsa kırpılır. `fonOutline` değişmez.
5. **Aynı yerde birden çok fon:** aynı (`side`, `segmentId`) grubunda k. fon içe doğru `k × 10 dp` kaydırılır. Sıra `productLayers` sırası.
6. **Eş fon (G3):** `fonPeer` yalnız aynı `segmentId`deki fonları sayar; kural aynı (tam bir sol, tam bir sağ).
7. **Etiket:** kenar fonları "Sol Fon", "Sağ Fon"; aynı etiket birden çoksa "Sol Fon 1", "Sol Fon 2". Orta: `side: 'right'` "Orta Fon · Sol", `side: 'left'` "Orta Fon · Sağ"; birden çok iç duvar ya da tekrar varsa numara: "Orta 2 Fon · Sol". Tuval adı (`layerCanvasNames`) mevcut kısa "Fon".
8. **Parça değişimi:** duvar silinir ya da cama çevrilirse o fonların `segmentId`si `null` olur, fon silinmez, kenara döner. Parça sırası değişirse duvarı izler; duvar kenara geçerse (artık iç değil) yine yerinde çizilir, yeni eklemede listelenmez.
9. Belge satır etiketi `productLayerLabels`ten, ek iş yok. `document.ts` çizim kaynağına `segmentId` fon için de geçer. Rustik ataması aynen; çizgi uçları fonun çizilen alanından.
10. İsabet (`layersAtPoint`) kaydırılmış ve orta fonda doğru çalışır, `fonOutline` üstünden.
- Test: `innerWalls`, seçici etiketleri, kök ve kaydırma, peer, duvar silme, geri al, kalıcılık gidiş-dönüşü.

### M7 · Küçük metinler
Mekanik ve duvar kağıdında kumaş kelimesi yanlış: `ProductRow` ve özet satırında "Kumaş ve fiyat" → **"Katalog ve fiyat"**, "Kumaş seçilmedi" → **"Kayıt seçilmedi"**. Tül, fon, güneşlikte aynen. Tek yardımcı `catalogNoun(type)` ya da eşdeğeri. PDF "—" aynen.

## 3. PM doğrulaması (emülatör, release)
Her çizim tuvalde ve teklif ile föy PDF'inde ölçülerek bakılır: stor + çıta + lazer, dikey stor üç açılma + lazer, zebra, tül stor, jaluzi + kurdele + motor iki yön, redüktör, plise altı tür, duvar kağıdı. Fon: renk, üç süs iki yönde, toplama; tül toplama. D-C-D-C-D pencerede Orta; aynı tarafa ikinci fon; duvar silme; force-stop; rustik orta fona atama. Dahil değil soluk. Eski sipariş görünümü bozulmuyor.

### 3a. PM doğrulaması sonucu (2026-11-04, emülatör, release + çizim paftası)
tsc temiz, jest 1642/1642. Bütün varyantlar `windowSketchSvg` ile tek paftada incelendi (25 çizim): stor çıta + lazer, dikey stor + lazer + orta açılma, zebra, tül stor iki zincir, jaluzi kurdele + motor, redüktör, plise altı tür, duvar kağıdı, fon rengi, saçak, bordür, bulyon, fon ve tül toplama, orta fon, aynı yere ikinci fon. Tuvalde (Skia) jaluzi + motor + kurdele, tül stor, çiftli plise PDF ile aynı. D-C-D-C-D: Fon adımında Orta; orta fon duvarda buluşuyor; bordo + toplama + bulyon; duvar silinince fonlar kenara, geri al eski hali. İmalat föyü: seçenek metni ve ek kalem basılıyor, fiyat yok, tek sayfa.
Bilinen kusurlar, ilk sürümde bırakıldı: aynı yere ikinci fonda "FON" etiketleri üst üste; kurdele, zebra bandı ve portray çerçevesi etiketin üstünden geçiyor; üç ve daha çok mekanik satırda pencere dikey uzuyor (mevcut satır kuralı).
Sınanmadı: "Orta 1/2", rustiğin orta fona atanması, dar ekran, force-stop sonrası orta fon (jest gidiş-dönüş var).

## 4. Dev notları

M1–M7 bitti (commit `Teslim M1` … `Teslim M7`, `main`, push yok). Geometri `mobile/src/drawing/layerDetails.ts`te (testi `layerDetails.test.ts`), Skia çevirici `DetailOps.tsx`, SVG çevirici `documents/detailOpsSvg.ts`. Boşlukta kalan kararlar (en yakın basit seçenek):

- **`patternFill` rengi:** zebra "koyu dolu bant" için mevcut `pliseBorder` tonu `#8A9A9B` (iki paletle aynı). `pattern` = `panelEdge` `#C6D0D1`.
- **Motor silindiri yeri:** kutunun hemen üstünde (`y = kutu.y − 9`), gövde üstünü geçmez (`max(…, body.top)`); kutu üst boşluğu 9 dp'den azsa kutu kenarına biner. Ayraç çizgisi silindirin iç ucundan 6 dp içeride, rengi `pattern` (koyu dolgu üstünde okunur).
- **Fon kıvrım çizgileri:** M5/1 "dolgu ve kıvrım çizgileri o hex" derken kıvrım çizgisi aynı hex olunca görünmez olurdu. Yalnız **dolgu** seçilen hex; kıvrım çizgisi ve dış hat `fonEdge` kaldı. Opaklık aynı.
- **`fonEdge` dönüşü:** `{ points, normals }` (her noktada birim normal). Bézier kenarda normal noktaya göre değişir, düz kenarda sabit. Örnekleme yay uzunluğuyla, ilk örnek yarım aralıkta (uçlara yapışmaz).
- **Süs/toplama çizim sırası:** saçak, bulyon, bordür ve toplama elipsi fon grubunun opaklığı DIŞINDA, tam opak çizilir (tül toplaması da tül opaklığı dışında). Dahil değil olanda grup solukluğu hepsini kapsar.
- **Orta fon etiketi numarası:** `productLayerLabels` yalnız katmanları görür (parça listesi yok), bu yüzden "Orta N" duvarın penceredeki sırası değil, FON KULLANAN duvarların ilk görünme sırasıdır. Tek duvarda numara yalnız aynı taraf tekrar ediyorsa (tekrar sırası), çok duvarda duvar sırası; çok duvarda aynı duvar+taraf tekrar ederse sonuna sıra eklenir ("Orta 1 Fon · Sol 2"). Seçicideki "Orta 1/2" düğme sırası `innerWalls` sırasıdır.
- **Tül storun stor bölmesi:** "dolgusuz" = zemin rect'i çizilmez, kenar + stor deseni çizilir (altta tül bölmesinin açık dolgusu ve dikey çizgisi görünür). Zincir kaydırması `LayerPlacement.chainInsetFactor` (=3) ile, `chainShape` okur.
- **Kırpma:** gövdeyi aşan fon (orta, kaydırılmış) Skia'da `Group clip`, SVG'de `clipPath` ile gövdeye kırpılır; geometri (fonOutline, isabet) kırpılmamış alandan çalışır. Rustik ucu gövdeye kırpılmış alandan alınır.
- **Kaydırma yönü:** `left` fon +x, `right` fon −x ("içe"); orta fonda da aynı.
- **`SketchLayer.chainSide`** hâlâ `effectiveChainSide` (belge yazısı); çizilen taraf placement'ta `drawnChainSide(layer)` ile, PDF modeline eklenen `options` üzerinden çözülür.
- **M7 kapsamı:** contract yalnız mekanik ve duvar kağıdını söylüyor; rustik "Kumaş ve fiyat"te kaldı (rustik kapsam dışı sayıldı). PricingModal başlığı ("Kumaş ve Fiyat") değişmedi (ProductRow ve özet satırı dışında istenmedi).
- **Dokunulan eski testler:** FonLayer literal'lerine `segmentId: null` (renderDocumentHtml, contract, document, productLayerGeometry, catalogPersistence, persistence, noteMarkerGeometry); `availableFonSides` testi `innerWalls` / fon etiketi / eş fon / catalogNoun testleriyle değişti (`product.test.ts`); `measurementStore.test.ts` addFon ve addFonPair artık dolu tarafa da ekler.
