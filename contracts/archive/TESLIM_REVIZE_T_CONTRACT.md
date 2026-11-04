# Teslim Revize T: Zincir Seçeneklerde, Çiftli Perdeler, Ölçü Etiketleri — Contract

**Tarih:** 2026-11-04 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize S. **Migration yok.** Kod `mobile/` altında.

Her iş ayrı commit (`Teslim T1: ...` …). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Arayüz metni tam Türkçe. Kural 7: ölçüler oran ya da dp sabiti. Tuval ve PDF aynı sonucu verir.

Kaynak: sahibinin 2026-11-04 emülatör incelemesi. **İlke:** ilk sürüm, perdeciye gösterilecek; aşağıdaki değerlerle yap, kusursuzlaştırma.

**Bu turda YOK (konuşuluyor, dokunma):** jaluzi türü / perde türü modülü, motor tipi (şarjlı, elektrikli, otomasyon) gösterimi, sipariş numarası, fiyat hesabı.

## 1. Kararlar — KİLİTLİ

### T1 · Katalog formunda birim sırası
Tür değişince birim düğmelerinin yeri değişiyor. `FabricFormBox` birimleri **sabit sırayla** çizer: `mt, m², adet`; yalnız türün izin verdikleri. Her türün varsayılan seçili birimi bugünkü gibi (Kumaş mt, Mekanik m², Yan Ürün ve Aksesuar adet, Duvar Kağıdı m²). Varsayılan için `CatalogCategoryInfo.defaultUnit` ekle; `allowedUnits[0]`a güvenen yerleri ona çevir.

### T2 · Zincir ve motor yönü seçeneklerde
1. **`ProductRow`daki "Zincir" çipleri** seçeneği olan tiplerde (stor, dikey stor, zebra, jaluzi) kalkar. Tül stor seçeneksizdir, panelde kalır.
2. **`DriveRows`:**
   - Çalışma şekli seçilmemiş ya da Manuel: **"Zincir Yönü"** Sol / Sağ. Mevcut `chain_side`a yazar (`setLayerChainSide`), `drive.side`a değil.
   - Motor, Otomasyon: **"Motor Yönü"**. Redüktör: **"Redüktör Yönü"**. `drive.side`a yazar.
   Seçili düğmeye tekrar dokununca boşalır.
3. **Zebra:** motor yok. `driveChoices('zebra') = []`, yalnız Zincir Yönü görünür. Eski zebra kaydındaki motor seçimi normalize ile düşer, kabul (yalnız test verisi).
4. Stor ve dikey stor: Manuel, Motor. Jaluzi: dört seçenek. Değişmez.
5. Seçenekler kısa özeti (`optionsSummary`) ve panel özet satırı zincir yönünü de göstersin: `Zincir Sağ`. Belge etiketinde çift yazılmasın, tek yerde kalsın (`chainLabelSuffix` davranışını kontrol et).

### T3 · Tül stor ve çiftli perde gösterimi
1. **Tül bölmesi desensiz:** `layerDetailOps` `tul_stor` + `tul` → dikey çizgi yok, düz açık dolgu. Stor bölmesi yatay çizgili kalır.
2. **Bölme başlıkları:** tül stor üst yarıda `TÜL`, alt yarıda `STOR`. Çiftli plise üstte `PLİSE ÜST`, altta `PLİSE ALT`. İki bölmenin de kendi etiketi olur (`labelHidden` izleyicide kalkar), her biri kendi ölçüsünü gösterir (T4). Not işareti konumu çakışırsa uyarla.
3. **Yan panel tek kart:** çiftli plise ve tül stor panelde iki ayrı kart değil, **tek kart** içinde bitişik iki bölme. Ortada ince ayırıcı, her bölmenin kendi ölçü çipleri ve bölme adı (Üst/Alt, Tül/Stor). Kart başlığı, seçenekler ve silme tek. Ayrı "Katalog ve fiyat" düğmeleri her bölmede kalır, çünkü fiyatları ayrı.

### T4 · Perde üzerinde en × boy
1. Bugün ölçü, etiket tek satıra sığmazsa düşüyor (`productCanvasLabel`). Yeni kural: tek satıra sığmıyorsa **iki satır**: ad, altında `120 × 200`. İki satır da sığmıyorsa mevcut dikey yazı yerleşimi. Ölçü, kutu gerçekten çok küçük değilse düşmez.
2. Biçim mevcut `productCanvasMeasure`: `en × boy`, boş olan `?`. İkisi de boşsa ölçü yazılmaz.
3. Bütün kutu ürünleri ve çift bölmeleri. Tül, fon panelleri de aynı kurala uyar. Tuval (`ProductLayerLabels`) ve PDF (`sketchLayersSvg`) aynı karar fonksiyonundan okur.

### T5 · Küçük çizimler
1. **Portray:** `PLISE_PORTRAY_INSET_RATIO` `0.12` → `0.06`.
2. **Redüktör çizimi** (jaluzi): zincir çizgisi yerine motora benzer bir kutu, ayırt edilsin diye. Seçilen yönde, motor silindirinin yerinde ve aynı renkte ama motor genişliğinin %60'ı kadar kısa; ucundan aşağı ince dikey çubuk (uzunluk kutu yüksekliğinin %35'i, gövde altını geçmez), çubuğun ucunda içi boş küçük halka. Yön yoksa çizilmez. `drawnChainSide` redüktörde `null` döner. Tuval ve PDF `layerDetailOps`tan okur, ayrı kod yok. Değerler adlı sabit.

## 2. Testler
1. Birim sırası: Kumaş, Mekanik, Yan Ürün sabit sıra; varsayılanlar.
2. `driveChoices`: zebra `[]`; stor, dikey stor iki; jaluzi dört.
3. Yön başlığı saf yardımcıdan: Manuel/seçilmemiş Zincir Yönü, Motor/Otomasyon Motor Yönü, Redüktör Redüktör Yönü.
4. Zincir yönü seçeneklerden `chain_side`a yazılır, motor yönü `drive.side`a; kalıcılık gidiş-dönüş.
5. Tül stor tül bölmesinde dikey çizgi yok; stor bölmesinde çizgi var; başlıklar ve iki ölçü; çiftli plise başlıkları ve iki ölçü.
6. Etiket kararı: tek satır, iki satır, dikey; kısmi ölçü `120 × ?`; boş.
7. PDF SVG: çift bölmelerde iki ayrı ölçü; dar kutuda ölçü iki satır.
8. Portray oranı; redüktör: silindir + çubuk + halka, zincir yok, iki yön, dar kutu.
9. Mevcut testleri yeni karara göre güncelle, gerekçesiz silme.

## 3. PM doğrulaması (dev yapmaz)
Release APK. Stor, dikey stor: Manuel → Zincir Yönü, Motor → Motor Yönü, sidebar'da çip yok. Zebra yalnız zincir. Jaluzi redüktör. Tül stor düz/çizgili, TÜL/STOR başlıkları, tek kart. Çiftli plise tek kart. Dar kutularda en × boy görünür. Portray. Katalog türü değişince birimler yerinde. Teklif + föy PDF. Force-stop.

## 4. Dev notları
- **Commit:** T3 ve T4 aynı etiket kararı ve aynı dosyalar üzerinde iç içe olduğundan tek commit (`Teslim T3+T4`); portray oranı (T5/1) de o commit'te. T5'te yalnız redüktör var.
- **T1:** `allowedUnits` artık hep `mt, m2, adet` sırasında (yeni `UNIT_DISPLAY_ORDER`); varsayılan `defaultUnit`. Düzenlenen kaydın izin dışı birimi de aynı sıraya girer.
- **T2:** Yön başlığı saf `driveSideTitle(kind)`. Zincir yönü `chain_side`a, motor/redüktör yönü `drive.side`a yazılır (ayrı alanlar, birbirini ezmez). Zincir yönü seçenek özetinde `Zincir Sağ` (çalışma şeklinden hemen sonra, yalnız manuel/seçilmemişken). Çift yazılmaması için `chainSuffix` seçeneği olan tiplerde boş döner; ek yalnız tül storda (seçeneksiz) kalır. Yani teklif/föy/özet etiketinden `· Zincir Sağ` kalktı, aynı bilgi seçenek satırında. Zebra normalize ile motorsuz.
- **T3:** Çift bölmelerinin `labelHidden`ı kalktı, `layerCanvasNames` bölme adlarını verir (Tül/Stor, Plise Üst/Plise Alt). Tek kart `ProductPairRow` (başlık, silme, seçenekler tek; her bölmede ad, not menüsü, ölçü çipleri, kendi katalog/fiyat düğmesi). İzleyici bölme not işareti özel durumu kaldırıldı (kendi etiketi var).
- **T4:** Karar `productCanvasLabel`de (tek yer): tek satır, sonra iki satır (`CanvasLabel.stacked`), sonra kutuda dikey, sonra yalnız ad. Panelde iki satır için `LayerPlacement.labelRoom` (etiket sütununda sonraki etikete ya da gövde altına kadar yer) eklendi. Zincirden kaçınma (`panelLabelSpot`) ve not işareti (`labelRect`, `productNoteMarkerCenter`) satır sayısını alır. **PDF artık ölçüyü de basar** (eski C4-g "yalnız ad" kuralı T4/3 ile kalktı; `windowSketch` `layer.measure`ı verir). PDF'te iki satır iki ayrı `<text>`, ölçü olanı `data-label-part="measure"`.
- **T5:** Redüktör `layerDetails.ts`te (`REDUCER_*` sabitleri): motor silindiri yerinde, motor genişliğinin %60'ı, dış uçtan halka yarıçapı kadar içeriden inen çubuk (kutu yüksekliğinin %35'i, halka gövde altını geçmez), ucunda içi boş halka. `drawnChainSide` redüktörde `null`; eski "redüktör zinciri çizer" testleri yeni karara göre güncellendi.
- **Açık gözlem:** Etiket sığması harf sayısından tahmin edilir (8 dp/harf); iki satırlı etiketin gerçek görünümü, panelde `labelRoom` yeterliliği ve tek kart yerleşimi cihazda görülmedi (PM). Panelde tül etiketi sütunun ortasına ortalı olduğundan iki satır alt kenara yakın çıkabilir; `labelRoom` bunu yer yoksa tek satıra/yalnız ada düşürür.
