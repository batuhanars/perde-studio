# Teslim Revizeleri C: Çizim (Tül/Güneşlik Deseni, Fon Kıvrımı, Zincir, Dahil Değil, PDF Tuvalle Bire Bir) — Contract

**Tarih:** 2026-10-21 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** 2026-10-20 teslim revizeleri (perdeci isteği: "tül, fon, güneşlik de PDF'te bire bir görünsün", "fon ve güneşlik tuvalde çizim olsun"), iki gerçek sipariş kağıdı (PM analizi hafızada), 2026-10-21 sahibi kararları (aşağıda).
**Önce:** `TESLIM_REVIZE_B_CONTRACT.md` bitmiş (B5 dahil). **Migration yok**, veri modeli değişmez.
**Sonra:** Faz 2 tasarımı (web + Supabase).

**Sahibi kararları:**
- (2026-10-20) Tül ve güneşlik pencereyi kaplayan desenle çizilir (bugün düz, yarı saydam dolgu; kağıttaki "woodyfab" jaluzi kumaşıdır, desen ondan bağımsız).
- (2026-10-20) Fon zaten kavisli; içine kıvrım çizgisi eklenir.
- (2026-10-21) **Tül seyrek, güneşlik sık:** ikisi de dikey ince çizgi; tülde seyrek ve açık, güneşlikte sık ve bir ton koyu. Jaluzinin yatay çizgileriyle karışmaz.
- (2026-10-21) **Dahil değil = soluk + kesikli kenar.** Tuvalde ve **teklif** PDF'inde. **İmalat föyünde hiç çizilmez** (föy imalat içindir).
- (2026-10-21) **Zincir = kutunun yanında sarkan çizgi** ve ucunda nokta, seçilen tarafta. Yön seçilmemişse çizilmez.
- PDF pencere çizimi ölçü ekranıyla **bire bir**: aynı şekiller, aynı desenler, aynı sıra, aynı oranlar.

Turlar sırayla: **C1** (ortak geometri, davranış değişmez) → **C2** (tuval) → **C3** (PDF). Her turun sonunda `npx tsc --noEmit` temiz, `npx jest` tamamı geçiyor ve ayrı commit atılmış olur. **Dev push etmez, tablete ve emülatöre dokunmaz** (doğrulama PM'in). Satır sonlarını koru.

## 1. Ne var, ne yok
**Var:** C-a … C-g aşağıda.
**Yok:**
- Veri, migration, store değişikliği.
- Yeni ürün tipi, yeni panel alanı, özet/belge **satır** değişikliği (B'de bitti).
- Gerçek ölçüye göre ölçekli perde çizimi. Şekil boyutları bugünkü kuralla (fon oranı `fonPanelWidthRatio`, mekanik satırları `mechanicalRows`).
- Göz kararı yeni renk. Renkler mevcut `SKIA_COLORS` / `DOC_COLORS` token'larından; yeni ton gerekiyorsa token olarak eklenir, iki dosyada aynı değerle (§2/C-b).
- Fon yüksekliğinin panel içine dikey yazılması (kağıtta var, istenmedi; ayrı iş).

## 2. Kararlar: KİLİTLİ

### C1 · Ortak geometri
**C-a. Tek geometri, iki çizer.**
- `productLayerGeometry.ts` saf fonksiyonları (yerleşim, `fonOutline`, `rustikCenters`, mekanik kutuları, etiket kuralları) `src/screens/measurement/components/` altından ekrandan bağımsız bir yere taşınır: **`src/drawing/`** (yeni klasör). Mekanik satır oranları (`theme/mechanicalRows.ts`) olduğu yerde kalır, oradan okunur.
- Desen geometrisi de buraya gelir (çizgi koordinatları, C2'de): Skia çizeri (`ProductLayerShapes`) ve SVG çizeri (`windowSketch.ts`) **aynı fonksiyonlardan** koordinat alır, ikinci bir hesap yazılmaz.
- Eski import yolları kalmaz; testler de taşınır. Bu turda **ekranda hiçbir şey değişmez** (refactor), test sayısı düşmez.
- `WindowSketch` modeli (`document.ts`) pencerenin çizilecek katmanlarını taşır: tip, fon tarafı, mekaniğin camı, `chainSide`, `included`, tuval etiketinin adı ve ölçüsü (`productCanvasMeasure`). Bugünkü `labels`/`bodyLabels` bunun yerine geçer. Föy modeli dahil olmayan katmanı **modele hiç koymaz**; teklif koyar (`included: false` ile). Filtre tek yerde, `isIncluded` ile.

### C2 · Tuval
**C-b. Tül ve güneşlik deseni.**
- Panelin tamamını kaplayan dikey ince çizgiler, panelin dikdörtgenine kırpılı. Dolgu bugünkü gibi kalır (yarı saydam), çizgiler üstünde.
- Tül: çizgi aralığı **16 dp**, kalınlık 1, renk açık. Güneşlik: aralık **6 dp**, kalınlık 1, renk bir ton koyu. Aralıklar PM değeri, tasarımda karşılığı yok; tek sabit olarak `src/drawing/`de durur, iki çizer okur.
- Çift tülde paneller üst üste biner (bugünkü gibi); desen hizası aynı olduğundan çizgiler çakışır, sorun değil.
- Renk token'ları: `tulLine`, `guneslikLine`. `SKIA_COLORS` ve `DOC_COLORS`a aynı değerle eklenir. Değer seçimi: mevcut `panelEdge` tülde, güneşlikte `fonStripe`ın tonu; dev mevcut paletten seçer ve §6'ya yazar, yeni renk uydurmaz.

**C-c. Fon kıvrımı.**
- Bugünkü dikey tarama (`PANEL_STRIPE_*`) kalkar, yerine **kıvrım çizgileri**: dış kenar ile iç Bézier kenar arasında, iç kenara uyumlu eğriler. `n = max(3, floor(üst genişlik / 12 dp))` çizgi; `i`inci çizgi `t = i / (n + 1)` ile üç noktanın (üst, kontrol, alt) dış kenar ve iç kenar arası doğrusal karışımı olan ikinci derece Bézier. Sağ fon aynalı (`fonOutline`'ın aynası).
- Taban dolgu ve kenar çizgisi kalır. Tek grup, tek opaklık (bugünkü kural).

**C-d. Zincir.**
- `chainSide` dolu mekanikte, kutunun seçilen alt köşesinden içeri **4 dp**, kutunun alt kenarından aşağı sarkan dikey çizgi: uzunluk kutu yüksekliğinin **%35**'i, gövde altını geçmez (geçecekse kısalır). Ucunda yarıçapı **3 dp** dolu nokta. Renk çerçeve rengi (`frame`), kalınlık `EDGE_STROKE`.
- Yön boşsa hiçbir şey çizilmez. Etiket değişmez (zincir yazısı tuvalde yok; satırlarda var).

**C-e. Dahil değil.**
- Katmanın bütün şekli (dolgu, desen, kenar, zincir; rüstikte noktalar) **0,35** ek opaklıkla çizilir (mevcut opaklıkla çarpılır).
- Kenarı kesikli: kesik **4 dp**, boşluk **3 dp**. Kenarı olmayan şekilde (tül, güneşlik) dikdörtgen kenarı yalnız bu durumda kesikli çizilir.
- Etiketteki `DAHİL DEĞİL` (B) kalır.

### C3 · PDF
**C-f. Pencere çizimi tuvalle bire bir.**
- `windowSketchSvg` gövdeyi ve parçaları bugünkü gibi çizer (⊓, ölçüler, yan yükseklikler, "Toplam"), **katmanları C-a'nın yerleşimi ve C-b…C-e'nin desenleriyle** ekler: tül, güneşlik, fon, mekanik kutular (stor düz, plise çapraz, jaluzi yatay çizgiler), rüstik noktaları, zincir. Çizim sırası tuvaldeki gibi: tül → mekanikler → fon → rüstik.
- Gövdenin en-boy oranı tuvaldeki kuraldan gelir (mekanik satır sayısıyla uzama, `bodyHeightFactor`), sabit 76 değil. `viewBox` yüksekliği bundan türer; mevcut kırpılma koruması (R2: bölüm yükseklikleri kutu ve çizgi payından türer) korunur.
- Dp değerleri PDF'te tuval-PDF ölçek oranıyla çarpılır (tek ölçek sabiti), ayrı sayı yazılmaz.
- **Etiketler:** tuvaldeki etiket metni ve sığma kuralı (`productCanvasLabel`, `labelFits`, `labelOrientation`) PDF ölçeğinde uygulanır: sığarsa ad + ölçü, değilse ad, o da sığmazsa yok. Bugünkü `stackedLabels` kalkar.
- Teklifte dahil olmayan katman C-e gibi soluk + kesikli; föyde yok (model koymaz, C-a).

**C-g. Belge sığması.**
- Çizim sütununun genişliği ve sayfa düzeni değişmez. Çok mekanikli pencerede gövde uzar; sayfa kırılması bugünkü kuralla.

## 3. Testler (zorunlu)
1. **C1 eşdeğerlik:** taşınan fonksiyonların mevcut testleri yeni yerde aynen geçer; tuval yerleşimi refactor öncesiyle aynı (mevcut yerleşim testleri).
2. **Desen geometrisi:** tül 320 dp panelde 16 dp aralık → 19 iç çizgi (kenarlar hariç; dev kuralı yazar ve testler); güneşlikte 6 dp. Çizgiler panel dışına taşmaz.
3. **Fon kıvrımı:** dar fonda en az 3 çizgi; her çizginin üst ve alt ucu panel içinde; sağ fon sol fonun aynası.
4. **Zincir:** `right` → çizgi kutunun sağ alt köşesinden 4 dp içeride; `null` → çizgi yok; gövde altına sığmıyorsa kısalır.
5. **Model:** teklif modeli dahil olmayanı `included: false` ile taşır, föy modeli taşımaz; yalnız dahil olmayan ürünü olan pencere föyde yok (B-g kuralı bozulmaz).
6. **SVG:** tül, güneşlik, fon, stor, plise, jaluzi, rüstik ve zincirli stor olan pencerede her şeklin `data-layer` işareti SVG'de var; dahil olmayanın grubunda opaklık ve `stroke-dasharray` var; föy SVG'sinde dahil olmayan yok. Parçasız pencere patlamaz.

## 4. Emülatör (PM)
Scratchpad'e `rc-` önekli ekran görüntüleri, release APK, B verisinin üstüne kurulum:
- Bir pencerede tül, güneşlik, sol fon, rüstik, stor (Zincir Sağ), jaluzi (dahil değil). Tuvalde: tül seyrek, güneşlik sık çizgili; fon içinde kıvrım çizgileri; storun sağ altından sarkan zincir; jaluzi soluk ve kesikli kenarlı.
- Teklif PDF'inde aynı pencere tuvalle yan yana karşılaştırılır: aynı şekiller, aynı sıra, jaluzi soluk. Föyde jaluzi yok.
- Çift tül ve sağ fon: aynalık ve çakışma.
- Dar pencere (`wm size 2048x1536`): tuval ve PDF çizimi taşmıyor.

## 5. PM doğrulaması
Emülatörde release APK ile, B APK'sının verisi üstüne kurulum → veri aynı → §4 ölçülerek. Geçerse push. B+C ikinci APK olarak sahibi tarafından WhatsApp'tan gönderilir (öncesinde perdeciye Drive yedeği aldırılır).

### 5a. PM doğrulaması (2026-10-21)
Emülatörde release APK (`38fb0e5`). **Geçti:** C1 (tuval aynı), C2 + C2-b (tül seyrek, güneşlik sık koyu, fon kıvrımı, sağ fon aynalı, zincir sol/sağ, dahil değil soluk + kesikli, dar ekran), C3 (teklif ve föy çizimi tuvaldeki şekillerle aynı; teklifte dahil değil soluk + kesikli, föyde yok; gövde mekanik satır sayısıyla uzuyor), B6.

**Açık bulgular (C4'e):**
- **C4-a.** Tam genişlikli etiket sütunu (tül + güneşlik) kalabalık pencerede mekanik kutuyla çakışıyor: tuvalde 4 etiket jaluzinin alt kenarına değiyor; PDF'te `TÜL 1` jaluzi kutusunun içine düşüyor. Sütun kuralı (`fullWidthLabelTops`) mekanik bitiş hizasının üstüne çıkmayı "kabul" sayıyordu; PDF ölçeğinde bu kabul edilemez.
- **C4-b.** Güneşliğin sık koyu çizgisi PDF ölçeğinde pencerenin tamamını griye boğuyor.
- Sahibi önerisi (2026-10-21, karar bekliyor): güneşlik desensiz, tülün arkasında düz dolgu; iki tül yan yana (kapama/kanat) çizilsin. İkincisi perdeciye soruluyor (kanat mı, üst üste iki kat mı; kanatsa genişlik önerisi yarıya iner, fiyatı etkiler).

## 7. C4 · Tül kanatları, güneşlik arkada, etiket sütunu (2026-10-21)

**Sahibi kararları (2026-10-21, perdeci teyidi):**
- **İki tül = ortadan açılan iki kanat.** Yan yana, pencereyi kaplayacak şekilde çizilir. Tül 1 solda, Tül 2 sağda (saklanan sıra; panel görünüm sırası ters olsa da çizim saklanan sıraya göre).
- **Pencerede iki ya da daha çok tül varken ölçü pencereden gelmez.** Perdeci: "ölçüleri pencerenin durumuna göre elle gireyim." Genişlik de yükseklik de elle; boşsa nötr `?` (tül ölçüsü isteğe bağlı, eksik sayımına girmez, B kuralı aynı). Tek tül varken B-c kuralı aynen geçerli.
- **Güneşlik desensiz, tülün arkasında:** düz dolgu, çizgi yok, tülden ÖNCE çizilir.
- Tül ve güneşliği mekanik gibi kutu olarak çizmek: **hayır** (PM önerisi, sahibi kabul).

**Yok:** migration (otomatik değer zaten `NULL` saklanıyor; ikinci tül eklenince ilk tülün boş alanı da artık `?` görünür, saklanan veri değişmez) · kanat genişliğinin ölçüye göre çizilmesi (kanatlar eşit) · tül adının "Sol Tül/Sağ Tül" olması (Tül 1 / Tül 2 kalır).

**C4-a. Ön değer kuralı (veri katmanı).**
- `effectiveWidth` ve `effectiveTulHeight` tülde pencerenin tül sayısını bilir: tül sayısı ≥ 2 ise yalnız katmanın kendi değeri (pencere ön değeri yok). Kural tek yardımcıda (örn. `tulUsesWindowDefaults(win)`); çağıranlar (panel çipi, tuval ölçüsü, fiyat önerisi, belge satırı, PricingModal "önerilen") kopyalamaz. Güneşlik ve rüstiğin ön değeri değişmez.
- Panel çipi: iki tülde değer boşsa nötr `?`, soluk ön değer yok. Tuş takımı boş açılır.
- Önerilen miktar: genişlik yoksa `null` (mevcut kural), "Önerilen hesaplanamıyor · Genişlik girilmemiş".

**C4-b. Tül kanatları (çizim, `src/drawing/`).**
- Tül sayısı `n ≥ 2`: gövde genişliği `n` eşit dilime bölünür, `i`inci tül `i`inci dilimde, tam yükseklik, seyrek desen (C-b) kendi dilimine kırpılı. Dilimler arasında kenar çizgisi (`panelEdge`, `EDGE_STROKE`) — kanatların birleştiği yer okunsun.
- Her kanadın etiketi kendi diliminde, tül etiket hizasında (`tulLabelTop`), `productCanvasLabel` / `labelFits` kuralıyla (sığmazsa ad, o da sığmazsa yok). Tam genişlik etiket sütununa girmez.
- `n = 1`: bugünkü gibi tam genişlik, etiket sütunda.
- Dahil olmayan kanat C-e gibi soluk + kesikli, yalnız kendi dilimi.

**C4-c. Güneşlik arkada, desensiz.**
- Güneşlik çizgisi (`guneslikLine`, C2-b) kalkar; yerine opak düz dolgu `guneslikFill`. Değer: paletteki `pliseStripe` (`#E2E9E9`); SKIA_COLORS ve DOC_COLORS'ta aynı. PM emülatörde ölçer, görünmezse değeri değiştirir.
- Çizim sırası: güneşlik → tül → mekanikler → fon → rüstik. Güneşliğin opaklığı `CURTAIN_OPACITY` değil tam (opak kumaş); tül yarı saydam olarak üstünde.
- `guneslikLine` token'ı ve sık çizgi sabiti silinir (ölü kod kalmaz).

**C4-d. Etiket sütunu mekanik kutuya binmez.**
- Tam genişlik sütunu (tek tül + güneşlikler) yalnız **mekanik bitiş hizası ile gövde altı arasındaki boş şeride** yerleşir. Önce ad + ölçü; sütun şeride sığmıyorsa yalnız ad; o da sığmıyorsa sığmayan satırlar gösterilmez (şekil etiketlerinin mevcut kuralı: kesik ya da taşan yazı yok). Bilgi panelde ve belge satırlarında zaten var.
- Aynı kural tuvalde ve PDF'te (ortak geometri); PDF ölçeğindeki etiket yüksekliğiyle hesaplanır.

**C4-e. Zincir en üstte (sahibi, 2026-10-21).** Alt alta iki mekanik satırında üstteki kutunun zinciri alttaki kutunun altında kalıyor (her kutu kendi zinciriyle çiziliyor). Zincirler kutulardan ayrılır, rüstik noktaları gibi ayrı bir geçişte çizilir: sıra güneşlik → tül → mekanik kutular → fon → **zincirler** → rüstik. Uzunluk ve konum C-d ile aynı; dahil olmayanın zinciri soluk kalır. Tuval ve PDF aynı sıra. Test: iki mekanik satırlı pencerede zincir çizimi bütün kutulardan sonra gelir (çizim listesi sırası).

**C4-f. PDF çizim sütunu büyür (sahibi, 2026-10-21).** Çizim içi veriler sıkışıyor, tabloda yer var. `.win-sketch` genişliği `26%` → **`40%`** (`renderDocumentHtml.ts`); tablo kalan alanı alır. Çizimin iç ölçeği sütun genişliğinden gelir (SVG `width=100%`), ek sabit yok; C4-d etiket sığma hesabı yeni ölçekle çalışır. Teklif ve föyde aynı. Test: belge HTML'inde sketch sütunu 40%.

**C4-g. PDF çizim etiketinde ölçü yok (sahibi onayı, 2026-10-21).** PDF çiziminde şekil etiketi yalnız ad (`TÜL 1`, `STOR`, `GÜNEŞLİK`); ölçü yanındaki tabloda zaten var, tekrarı sıkışıklığın asıl sebebi. Tuvalde ölçü kalır (orada tablo yok). C-f'deki "bire bir" kuralından bilinçli sapma, yalnız etiket metninde; şekiller, sıra, desen aynı. Sığma kuralı (`labelFits` / `labelOrientation`) ad üzerinden çalışır; C4-d'nin "önce ölçü düşer" adımı PDF'te zaten boştur. Test: teklif ve föy SVG'sinde ` × ` ölçü metni yok, tuval etiketinde var.

**Testler (zorunlu):**
1. İki tül: `effectiveWidth`/`effectiveTulHeight` elle değer yoksa `null`; birini silince kalan tül yine pencereden alır. Tek tülde B-c testleri aynen geçer.
2. İki tülde fiyat önerisi `null`, belge satırında genişlik `?` değil `—` (isteğe bağlı ölçü kuralı).
3. Kanat dilimleri: 2 tülde iki eşit dilim, 3 tülde üç; desen çizgileri dilim dışına taşmaz; etiket kendi diliminde.
4. Çizim sırası güneşlik → tül; güneşlikte çizgi yok.
5. Etiket sütunu: 1 mekanik satırlı pencerede 4 etiket → hiçbir etiket mekanik kutunun alt kenarının üstüne çıkmaz; şerit dar ise önce ölçü düşer, sonra satır.

**Emülatör (PM):** iki tül + iki güneşlik + jaluzi + stor: tuvalde Tül 1 sol yarıda, Tül 2 sağ yarıda, güneşlik çizgisiz arkada, hiçbir etiket jaluziyle çakışmıyor; teklif ve föy PDF'inde aynısı; iki tülün çipleri boş `?`; bir tülü silince kalan tül `364` önerilen değeri alıyor.

**C4 PM doğrulaması (2026-10-21, emülatör, `301082d`):** geçti. İki tülde çipler `?`, tabloda `—`; kanatlar yarı yarıya, birleşim çizgisi ortada (225→207, tül çizgisi 225→220); güneşlik düz dolgu arkada; etiketler jaluziyle çakışmıyor (tuval + teklif); zincirler kutuların üstünde, dahil olmayan storun zinciri jaluzi üstünde soluk; teklif çizimi %40, etiket yalnız ad; tül silinince kalan tül `364` pencereden. **Açık küçük bulgu:** kanat etiketi (`TÜL 1`) aynı taraftaki mekanik zincirinin altında kalabiliyor (zincir noktası etiketin üstüne düşüyor); okunuyor, ayrı iş.

## 6. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

**C2 (dev) renk seçimi ve not:**
- `tulLine` = `#C6D0D1` (`panelEdge`), `guneslikLine` = `#E4EAEA` (`fonStripe`); `SKIA_COLORS` ve `DOC_COLORS`ta aynı değer. Contract'ın önerdiği paletten alındı, yeni renk uydurulmadı.
- DİKKAT (PM karar versin): sahibi kararı "güneşlik bir ton koyu", ama `fonStripe` (`#E4EAEA`) `panelEdge`den (`#C6D0D1`) AÇIK. Çizgi aralığı sık (6 dp) olduğundan toplam görünüm koyu olabilir, ama tek çizgi tülünkinden soluk. Emülatörde koyu görünmezse paletten `pliseBorder` (`#8A9A9B`) ya da `pliseStripe` ara ton adayları; sadece iki dosyada `guneslikLine` değeri değişir.
- Zincir noktası gövde altını geçmesin diye çizginin ucu `body.bottom - 3 dp`ye kısılır (yalnız çizgi değil nokta da gövde içinde).
- PM kararı (2026-10-21): guneslikLine = pliseBorder #8A9A9B, emülatörde fonStripe görünmedi. Tül #C6D0D1 kalır.

**C4 (dev) yorum notu:**
- C4-d "önce ölçü düşer, sonra satır gizlenir": etiket yüksekliği ölçüyle değişmediği için şöyle uyguladım: sütun şeride `LABEL_HEIGHT x 1,15` aralıkla sığıyorsa ad + ölçü; sığmıyorsa yalnız ad ve sıkı aralık (`LABEL_HEIGHT`); o da sığmıyorsa sığmayan son satırlar gizlenir. Sıkı aralık PM değeri değil benim yorumum; yanlışsa `fullWidthLabelLayout` tek yerde.
- Tül kanatları + güneşlik birlikteyse kanat etiketleri tek satırı paylaşır (satır 0), güneşlikler altındaki satırlarda.
- C4-f: PDF sütunu %40 olunca fiziksel yazı büyür; `SKETCH_SCALE` (dp -> birim) değişmedi, sığma hesabı viewBox birimiyle aynı kaldı (SVG `width=100%`).
