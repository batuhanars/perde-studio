# Teslim Revize BN — Gerçekçi perde çizimleri — 2026-12-23

**Durum:** PUSH EDİLDİ 2026-12-23 (`37df54c`), sahibi onayıyla. Kalan küçük kontroller TASK.md'de. 1.0.22 / kod 23 AAB'si bu çizimlerle yeniden derlendi (§10'daki "sonraki sürüm" geçersiz).
**Kapsam:** yalnız görünüm. `shared/drawing`, `shared/documents`, tablet tuvali; panel aynı ortak koddan alır. Veri, fiyat, ölçü, migration, senkron, paket: DEĞİŞMEZ.
**Görsel referans:** `TESLIM_REVIZE_BN_taslak/` (`mekanik.png`, `secenekler.png`, `plise-turleri.png`, `kumas2.png`). Sayısal değerlerin kaynağı aynı klasördeki betikler (`make.py` jaluzi/zebra/katlama, `set2.py` stor/dikey/tül stor/plise = `plise1`, `opts.py` seçenekler, `kumas2.py` kumaş). Betikler referanstır, ürün koduna taşınmaz.

## 1. Sahibi kararları (12-23)
- Perdenin türü çizimden belli olur; çözüm koddan çizilen vektördür. Fotoğraf çizime konmaz (katalog fotoğrafı ayrı iş).
- 7 mekanik ve seçenekleri taslaktaki gibi. Jaluzi: gerçekçi, ahşap damarsız.
- Kurdeleli jaluzide ipler GÖRÜNÜR kalır.
- Fon tamamen KAPALI: arkasındaki mekanik ve tül görünmez. Tül yarı saydam, güneşlik kıvrımlı kapalı kumaş.
- PDF'teki cam kutusu KALKAR; duvar parçaları tuvaldeki gibi açık gri.
- PM önerisi, devretmeyle onaylanmış sayılır: koyu perdede kaybolan işaretler açık renge döner (§5).

## 2. Değişmeyenler
- Sabit model ilkesi: ölçü yalnız etikette. Yerleşim, kutu/panel boyları, fon ve bağ eğrileri (`fonOutline`, `tulGatherOutlines`), çizim sırası (`layerDrawList`), dokunma alanları ve etiket konumları aynen kalır.
- Seçenek geometrileri (çıta, lazer, kurdele, zincir, motor, redüktör, plise türleri, fon süsleri, Rustik, duvar kağıdı) aynen kalır, yeni zeminin üstüne çizilir.
- Dahil olmayan katman: ek opaklık + kesikli kenar.
- Tuval = PDF = panel: aynı işlem listesi. Skia ya da SVG tarafında ayrı şekil kararı yazılmaz.

## 3. Çizim dili (`DrawOp`)
- `gradient`: dikdörtgen, yatay/dikey yön, duraklar (konum, hex, opaklık), isteğe bağlı köşe yarıçapı.
- `polygon`: noktalar, hex dolgu, isteğe bağlı opaklık.
- `rect` ve `polyline` gerekirse hex kabul eder. `batchDrawOps` sırayı korur; aynı dolgulu ardışık çokgenler tek yola toplanır.
- SVG gradyan kimliği içeriğinden türetilir: aynı belgede iki pencere çakışmaz, çıktı her üretimde aynıdır.
- Zemin çizimi yeni saf modülde (`shared/drawing/layerSurface.ts`, 400 satırı aşarsa mekanik/kumaş diye ikiye bölünür): `layerSurfaceOps(placement)`. `layerDetails.ts`e eklenmez. Renk yardımcıları (`mix`, tonlar) saf ve testli; koyu eşiği mevcut `relativeLuminance` < 0,25.

## 4. Zeminler
Renk = seçili perde rengi, yoksa taslaktaki renksiz ton (kumaşta mevcut `fonFill`, `guneslikFill`, tülde beyaz). Uygulamanın ürettiği boylarda ölçekle değil dp ile çizilir.
- **Jaluzi:** ~9 dp lamel, kasa 8, alt çıta 6, arada cam rengi, ip çiftleri (dar kutuda azalır).
- **Stor:** rulo 11, altında gölge, alt ağırlık 6, hafif yatay ışık. **Tül stor:** üst bölme tül ağı, alt bölme stor (`pairPart`). **Zebra:** kasa 11, 6 bant.
- **Dikey stor:** ~15 dp lamel, ray 8. **Plise:** `plise1` zikzak kenar, ~11 dp kıvrım, üst/alt profil 7; çiftlide her bölme kendi içinde.
- **Katlama:** BM düzeni (%84 / 4 kat, etek 3 kıvrım), üç şeritli gölge yerine yumuşak gradyan.
- **Tül:** kıvrımlı, grup opaklığı 0,45 (bağlıda 0,8). **Güneşlik:** kapalı, 7 yumuşak kıvrım. **Fon:** opaklık 1, 4 kıvrım (panel genişliğiyle artar).
- Düz kumaş tek çok duraklı yatay gradyandır; çokgen yalnız bağlı kumaşta. Bağlı fon ve tülde bağ hizasında koyu ton bant.
- Kanatlı tül (çoklu tül) ayracı korunur; desen her kanatta kendi içinde.
- Çok dar ya da kısa kutuda (genişlik < 24 dp ya da yükseklik < 40 dp) negatif ölçü, sıfıra bölme, taşma olmaz: kasa ve profil küçülür.
- Eski `pliseStripeLines`, `jaluziLines` ve `katlama` gölge şeritleri kullanılmaz hale gelirse silinir.

## 5. Okunurluk
- Etiketler her zeminde okunur: mevcut zemin/kontur (`panelLabelNeedsBackdrop`) artık kapalı fon, renkli güneşlik ve kıvrımlı tülde de çalışır. Tuval ve PDF aynı kural.
- Koyu perdede (parlaklık < 0,25) kutunun ÜSTÜNE düşen koyu işaretler açık tona döner: zincirin kutu içindeki parçası, redüktör kolu, lazer, plise tür işaretleri. Kutu dışındaki zincir ve motor silindiri bugünkü renginde. Tek yardımcı fonksiyon; açık ton adlandırılmış sabit. Fon süslerinin rengi değişmez. İstisna (PM, 12-23): vidalı plisenin noktaları ve slim çizgisi açık tona dönmez (her renkte açık gri olan profilin üstüne düşer); yapışkanlı dalgası ve portray çerçevesi açık tonda kalır.

## 6. PDF cam kutusu (`windowSketch.ts`)
- `data-kind="glass"` kutusu, `GLASS_*` sabitleri ve etiket için kutu kısaltma kodu silinir.
- `wall` parçaları gövde boyunca `DOC_COLORS.wallFill` ile dolar (`windowScreenSvg.ts`teki gibi), katmanların altında. Cam boş kalır. Yazıcıda açık gri görünmezse PM tonu ayarlar.
- Bilerek değişen belge anlık görüntüleri (snapshot) güncellenir; raporda hangileri olduğu yazılır.

## 7. Hız
- Tuvalde her katmanın işlem listesi `useMemo` ile; yakınlaştırma ve kaydırmada yeniden üretilmez.
- Testle sınır: bir katmanın zemini en çok 150 işlem; tül ağı çizgileri tek yolda toplanır.
- PM emülatörde ölçer: 36 pencereli siparişte Özet ve oda geçişi, bugünkü sürümle yan yana. %25'ten fazla yavaşlarsa tur kabul edilmez, sadeleştirilir.

## 8. Dev kontrolleri
Önce test: her tür için işlem listesi (renksiz, açık, koyu, dar), sınırların içinde kalma, renk yardımcıları, SVG kimlikleri, cam kutusunun yokluğu, duvar dolgusu. mobile tsc + jest, panel typecheck + test.
Kurallar: push yok, uzak veritabanı yok, emülatör/Gradle yok, paket yok, satır sonları korunur; `panel/src/auto-imports.d.ts` ve `.impeccable/` commit'e girmez.
Commit'ler: `Teslim BN-1: gradyan/cokgen + mekanik zeminler` · `Teslim BN-2: kumas zeminleri + okunurluk` · `Teslim BN-3: PDF cam kutusu kalkar, duvar gri`.
Rapor: commit'ler, test sayıları, değişen snapshot'lar, contract dışı gözlemler.

## 9. Kabul (PM, emülatör release APK + panel)
1. 7 mekanik: renksiz, bej, siyah; dar ve geniş cam; taslakla yan yana.
2. Seçenekler taslaktaki gibi; siyah perdede hepsi okunuyor.
3. Tül, çoklu tül, bağlı tül, güneşlik, düz/bağlı/orta fon; saçak, bulyon, bordür ve Rustik yeni fonla uyumlu.
4. Karışık pencere: tül + bağlı fon + stor. Fon kapalı, etiketler okunuyor.
5. Teklif ve imalat föyü tuvalle aynı; cam kutusu yok, duvar gri; siyah beyaz baskı görünümünde türler ayırt ediliyor.
6. Panel: salt okunur ve düzenleme çizimi aynı, koyu tema bozulmamış.
7. Dahil olmayan ürün soluk; dokunma ve seçim eskisi gibi.
8. Hız ölçümü (§7).

## 10. Yayın
1.0.22 / kod 23 AAB'sini BEKLETMEZ. Bitince push edilir, sonraki tablet sürümüyle çıkar. Panel push ile canlıya gider: tablet güncellenene kadar panel yeni, tablet eski çizimi gösterir (veri aynı).
