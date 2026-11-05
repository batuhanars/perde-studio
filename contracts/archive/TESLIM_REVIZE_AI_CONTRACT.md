# Teslim Revize AI: Kurdele Aralığı Ayarı — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AH. **Migration var: v21.** Kod `mobile/` altında.

İki commit (§1, §2; `Teslim AI: ...`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Yalnız satır sonu farkıyla `M` görünen test dosyalarını commit'e katma: `git add` dosya adıyla. Contract dosyası commit edilmez. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: sahibi 11-05. Aralığı perdeci Ayarlar'dan girer, hazır sayı yok (pile ve minimum ölçü deseni). Geçici 20 cm kalkar. Emülatörde 400 cm'de çizgiler birleşip kutuyu tek renk gösterdi (AG doğrulaması).

## 1. Ayar
1. `SCHEMA_V21`: `ALTER TABLE shop_settings ADD COLUMN ribbon_spacing_cm REAL CHECK (ribbon_spacing_cm > 0);` Mevcut satır `NULL`. Yayınlanmış migration'lara dokunulmaz.
2. `ribbonSpacingCm: number | null`: `catalog.ts` ayar tipi ve varsayılan `null`, `rows`, `setRibbonSpacingCm` (`setRule` deseni: sıfır ve negatif kabul edilmez, `null` boşaltır).
3. Ayarlar → Kumaş Payı sekmesi, `QuantityRulesCard`ın altına ayrı kart `Çizim Ayarları`: `RuleField` paylaşılır (aynı dosyadan dışa aktarılır ya da kendi dosyasına çıkar, kopya yok). Alan `Kurdele aralığı`, birim `cm`, `NumericKeypad`. Açıklama: `Jaluzide bu aralıkla kurdele çizilir. Boş bırakılırsa 2 kurdele çizilir. Yalnız çizimi etkiler, fiyatı değiştirmez.`

## 2. Çizim
1. `RIBBON_SPACING_CM` kalkar.
2. `ribbonRatios(widthCm, spacingCm)`: `spacingCm` `null` ya da pozitif değilse ya da genişlik boşsa `RIBBON_POSITIONS`. Doluysa `n = max(2, floor(widthCm / spacingCm))`, oran `(i + 1) / (n + 1)`.
3. Aralık çizime var olan yerleşim yolundan gelir: `productLayerPlacements` jaluzi yerleşimine `ribbonSpacingCm` ekler (`widthCm` deseni, öbür tiplerde alan yok, var olan test bunu bekliyor). Tuval (`WindowFrame`) `useCatalogStore` ayarından, PDF (`windowSketch`, `sketchLayout`) belgeyi kuran yerdeki ayardan okur. Belge modelinde ayar yoksa geçirilir; yeni global okuma yazılmaz, saf katman store import etmez. Yapı buna izin vermiyorsa dur, PM'e dön.
4. **Sıkışma.** Çizgi kalınlığı aralıktan türer, tek saf yardımcı: `gap = box.width / (n + 1)`, `lineWidth = clamp(gap × 0.3, 1, RIBBON_WIDTH_DP)`. Renkli kurdelenin alt çizgisi `lineWidth + min(2, lineWidth × 2 / 3)`. `gap ≥ 10 dp` iken bugünkü 3 ve 5 dp aynen.
5. **Üst sınır.** Çizilen çizgi sayısı en çok `floor(box.width / 2)`: çok küçük aralık (örn. 1 cm) binlerce çizgi üretmesin. Yalnız çizim, veri yok. Sınıra takılınca da eşit dağılır.
6. Tuval ve PDF aynı `layerDetailOps`tan çizer, ikinci hesap yazılmaz. Etiket ve dokunma alanı değişmez.

## 2b. Fon rengi serbest seçici (sahibi 11-05, ayrı commit)
Üçüncü commit `Teslim AI: fon rengi serbest renk secici`. Fon rengi de kurdele rengi gibi yalnız ölçü ekranında ayırt etmek içindir, zaten metne girmez.
1. `FonRows`: `ColorDots` yerine var olan `ColorPickRow`, başlık `Renk`, pencere başlığı `Fon Rengi` (satır başlığı ve pencere başlığı ayrılamıyorsa ikisi de `Fon Rengi`). Saklama alanı aynı (`FonOptions.color`), eski palet değerleri okunur ve seçicide doğru konumda açılır.
2. `ColorDots` ve başka tüketicisi kalmazsa `FON_COLORS` ile `theme/fonColors.ts` kalkar; bağlı yorumlar düzeltilir.
3. Metin değişmez: renk özette ve belge metninde yok. Çizim dolgusu aynı (`fonFillOverride`), tuval ve PDF. Test: serbest hex fon dolgusunda çıkıyor, özet metninde yok, eski palet değeri okunuyor.

## 2c. Bordür, Saçak, Bulyon yalnız seçeneklerde (sahibi 11-05, ayrı commit)
Dördüncü commit `Teslim AI: bordur sacak bulyon yalniz seceneklerde`.
1. Ürün Ekle `Bileşen` grubundan Bordür, Saçak, Bulyon kalkar: `LayerComponent`, `LAYER_COMPONENTS`, `canTake`, `componentDetailKind`, `optionsPatchFor`, `BASE_NAMES`te bağlı dallar silinir. Kalan: Toplama, Motor, Redüktör, Kurdele, Jumbo Kasa, Zıgıl.
2. `FonRows`: her biri için `SwitchRow` (`Bordür`, `Saçak`, `Bulyon`). Kapalı: yön satırı yok. Açınca altında `Yön` çipleri (Sol, Sağ).
3. Veri değişmez: `border`, `fringe`, `pompom` `CurtainSide | null`, hazır yön yok. Anahtar açılıp yön seçilene kadar veri yazılmaz (satır içi yerel durum); yön seçilince yazılır, çizim ve kalem o anda doğar. Pencere yön seçilmeden kapanırsa süs eklenmemiş olur. Kayıtlı yönlü süs açık görünür, yönü işaretli. Anahtarı kapatmak `null` yazar, kalem `syncOptionAddons` ile silinir. Seçili yöne yeniden dokunmak yönü silmez (kapatma anahtarla).
4. Otomatik fiyatsız kalem ve `Taban · etiket` kuralları değişmez (§ AH/2): `isBaseAddonName` ve `layerAddonBases`te üç taban kalır. Katalog `Katalog ve fiyat` → Ek Kalemler → Düzenle → `Katalogdan Seç` ile seçilir, ad o yoldan elle gelir.
5. Testler: üç bileşen hedef listesinde yok; anahtar ve yön yazımı; yönsüz kapanış veri yazmıyor; kapatma kalemi siliyor; eski kayıt açık görünüyor.

## 2d. Manuel çipi geri gelir (sahibi 11-05, ayrı commit)
Beşinci commit `Teslim AI: Manuel cipi secili gorunur`. AH §1/1'in çip kısmı geri alınır.
1. `DriveRows`: `Çalışma Şekli` çipleri yine `driveChoices` (`Manuel` dahil). `driveChipChoices` ölü kalırsa kalkar.
2. Motor ya da redüktör yoksa `Manuel` SEÇİLİ görünür: `kind` `null` ve `manual` ikisi de. `Zincir Yönü` satırı bugünkü gibi.
3. Seçili `Motor` ya da `Redüktör`e yeniden dokunmak ve `Manuel`e dokunmak `kind: 'manual'` yazar; seçili `Manuel`e dokunmak değişiklik yapmaz. Çizim, zincir, ek kalem kuralları aynı (`manual` ve `null` eş davranır).
4. Değişmeyen: `driveParts` `manual` metnini yazmaz (AH §1/2); özet ve belgede `Manuel` yazısı yok, `Zincir Sağ` var. Ürün Ekle'de Motor ve Redüktör aynen kalır.
5. Testler: `null` ve `manual` seçili çip değeri (saf yardımcı); dokunma yazımı; özet metni `Manuel` içermiyor.

## 2e. Yönsüz motor yok (sahibi 11-05, ayrı commit)
Altıncı commit `Teslim AI: Urun Ekle motor reduktor yon zorunlu`.
1. `ComponentAddFlow`: `Yönsüz Devam` düğmesi kalkar. Motor ve Redüktörde yalnız Sol, Sağ.
2. `applyLayerComponent`: Motor ve Redüktörde yön yoksa seçenek yazılmaz, aynı dizi döner (`gather` tül deseni).
3. Seçenekler penceresi bu turda değişmez: Motor seçip yön seçmeden kapanırsa kayıt yönsüz kalır, eski kayıtlar da okunur (PM sahibine soruyor). Sapma yazma.
4. Testler: yönsüz çağrı no-op; düğme kaynaktan kalktı, yönlü akış aynı.

## 3. Testler
- Migration: v20'den v21; `NULL`; 0 ve negatif CHECK.
- Ayar: yazma, boşaltma, sıfır reddi, rows gidiş-dönüş, kalıcılık.
- `ribbonRatios`: boş aralık 250 cm'de eski iki konum; 20 ile 250 → 12; 50 ile 250 → 5; 80 → 4 (20 ile); küçük genişlik en az 2; boş genişlik eski konum.
- Kalınlık: geniş kutuda 3 ve 5; dar kutuda incelir, en az 1; üst sınır.
- `layerDetailOps`: ayarlı ve ayarsız; SVG aynı sayı; stor yerleşiminde alan yok.

## 4. Dev notları
- Commit'ler: v21 ayar + Çizim Ayarları kartı (§1); kurdele çizimi (§2); fon serbest renk (§2b); Bordür/Saçak/Bulyon yalnız seçenekte (§2c); Manuel çipi (§2d); yönsüz motor yok (§2e).
- Aralık yolu: `productLayerPlacements` ve `sketchLayout` sonuna isteğe bağlı `ribbonSpacingCm` parametresi (varsayılan `null`); tuval `WindowFrame`de `useCatalogStore`dan, PDF `WindowSketch.ribbonSpacingCm` alanından (`windowSketch(win, shop.ribbonSpacingCm)`, belge kurulurken ayar). Saf katman store import etmez.
- Üst sınır boş kutuda: `floor(genişlik/2)` çizgiden az ise (4 dp altı kutu) çizgi sayısı eşit dağılımla o sınıra iner, ayarsız 2 kurdele de dahil.
- `RuleField` `QuantityRulesCard.tsx`ten dışa aktarıldı, `DrawingSettingsCard.tsx` kullanıyor.
- Eski migration testlerindeki `toBe(20)` sürüm iddiaları 21'e çıkarıldı (v20 testi dahil); test dosyalarına ShopSettings alanı eklendi.
- `driveChipChoices` kalktı; yerine `driveChipSelected` / `driveChipTap` (saf). `trimSwitchOn` fon süsü anahtarı için saf yardımcı; anahtar-yön beklemesi `TrimSideRow` yerel durumunda.
- Doğrulanmadı: arayüz (Ayarlar kartı, anahtar/çip davranışları, tuval/PDF görünümü) yalnız tsc + jest ile; emülatörde bakılmadı. PDF'te ayarın belgeye geçişi için ayrı uçtan uca test yazılmadı (alan geçişi tip ile garanti, `layerDetailOps` ve yerleşim testli).
- Çalışma kopyasında satır sonu farkıyla M görünen `catalog.test.ts` ve `newProducts.test.ts` bir `git stash`/`pop` sonrası temiz göründü; commit'e girmedi.

## 5. PM doğrulaması (emülatör, release APK)
1. v20 verisiyle açılış; ayar boş; kurdeleli jaluzi 2 çizgi, tuval ve PDF.
2. Ayarlar'dan 50: 250 cm'de 5 çizgi; 400 cm'de 8; force-stop sonrası duruyor.
3. Ayar 20, 400 cm renkli: kutu tek renk değil, çizgiler ayrı ölçülür; tuval ve PDF.
4. Sil ile boşalt: 2 çizgi. 0 kabul edilmiyor.
5. Kilitli siparişte kurdele çizimi yeni ayarla, tutar aynı.
