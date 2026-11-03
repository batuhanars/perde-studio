# Teslim Revize K: Katalog — Contract

**Tarih:** 2026-11-03 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize J (`23589a2`, sürüm 5 / 1.0.4). **Migration: v14.** Kod `mobile/` altında.

Her iş ayrı commit (`Teslim K1: ...` …). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, sürüm artırmaz.** Satır sonlarını koru. Kod İngilizce, arayüz metni tam Türkçe.

Kaynak: vault `perde-app-gorusme-2026-11-03-usta.md` §Katalog. Dört turun ikincisi.

## 1. Ne var, ne yok
**Var:** K1 kayıt grubu + migration · K2 Katalog ekranı ve sekmeler · K3 seçici gruba göre süzülür · K4 ölçü ekranından katalog · K5 aksesuar formunda katalogdan seçim.
**Yok:** yeni ürün tipi · "+ Ek Kalem" (yan ürün kataloğu burada doldurulur, kullanımı Revize L) · seçenekler · `Fabric` tipinin yeniden adlandırılması.

## 2. Kararlar — KİLİTLİ

### K1 · Kayıt grubu + migration v14
1. `src/domain/catalog.ts`: `CatalogCategory = 'fabric' | 'mechanical' | 'side_product' | 'accessory' | 'wallpaper'`. `Fabric.category` zorunlu. JSDoc: `Fabric` artık katalog kaydı demektir, ad büyük yeniden adlandırma olmasın diye kaldı.
2. Tek tablo, tek yer (`CATALOG_CATEGORIES`, sekme sırası bu):

| category | label | newLabel | allowedUnits |
|---|---|---|---|
| `fabric` | Kumaş | Yeni Kumaş | mt |
| `mechanical` | Mekanik | Yeni Mekanik | m2 |
| `side_product` | Yan Ürün | Yeni Yan Ürün | adet, mt, m2 |
| `accessory` | Aksesuar | Yeni Aksesuar | adet, mt, m2 |
| `wallpaper` | Duvar Kağıdı | Yeni Duvar Kağıdı | m2, adet |

3. **SCHEMA_V14:**
   ```sql
   ALTER TABLE fabrics ADD COLUMN category TEXT NOT NULL DEFAULT 'fabric'
     CHECK (category IN ('fabric','mechanical','side_product','accessory','wallpaper'));
   UPDATE fabrics SET category = 'accessory' WHERE unit = 'adet';
   UPDATE fabrics SET category = 'mechanical' WHERE unit = 'm2';
   UPDATE fabrics SET category = 'accessory'
     WHERE id IN (SELECT fabric_id FROM product_layers WHERE type = 'rustik' AND fabric_id IS NOT NULL);
   UPDATE fabrics SET category = 'mechanical'
     WHERE id IN (SELECT fabric_id FROM product_layers WHERE type IN ('stor','jaluzi','plise') AND fabric_id IS NOT NULL);
   UPDATE fabrics SET category = 'fabric'
     WHERE id IN (SELECT fabric_id FROM product_layers WHERE type IN ('tul','fon','guneslik') AND fabric_id IS NOT NULL);
   ```
   Sıra önemli: birime göre tahmin, sonra kullanım. İki yerde kullanılan kayıtta kumaş kazanır. Arşivli kayıtlar da aynı işlemi görür. `rows.ts` okur ve yazar.
4. Store: `FabricInput.category` zorunlu. Aynı kayıt kontrolü (`findDuplicateFabric`, `FabricIdentity`) kategoriyi de içerir: aynı ad iki ayrı grupta olabilir.
5. Saf yardımcılar, `catalog.ts`: `categoryForProduct(type: ProductType): CatalogCategory` (`tul`,`fon`,`guneslik` → `fabric`; `stor`,`jaluzi`,`plise` → `mechanical`; `rustik` → `accessory`), `fabricsInCategory(fabrics, category)`. `catalogSummary(fabrics, category)`: "N kayıt · M marka". `emptyCatalogMessage` genel metin: "Henüz kayıt eklenmedi." / "Eşleşen kayıt bulunamadı."
- Test: migration (birim tahmini, kullanım önceliği, arşivli kayıt, boş tablo), yardımcılar, aynı kayıt kontrolü, yedekten geri yükleme yolu v13 → v14.

### K2 · Katalog ekranı ve sekmeler
1. Sol menü ve başlık: **"Katalog"**. Alt metin seçili sekmenin özeti.
2. Ekran gövdesi yeni `src/screens/catalog/CatalogPanel.tsx`e taşınır: sekmeler, arama, "+ Yeni …", marka çipleri, tablo, ⋮ menüsü, form. `CatalogScreen` yalnız `ScreenTopBar` + `CatalogPanel`. Props: `initialCategory?`, `onSummaryChange` ya da eşdeğeri. Kopya yazılmaz.
3. **Sekmeler** (`CatalogTabs.tsx`): tablo sırasıyla beş sekme, varsayılan Kumaş. Dokunma hedefi `TOUCH.rowMin`; dar ekranda yatay kayar, sabit piksel genişlik yok. Sekme başına kayıt sayısı rozetsiz, yalnız etiket. Sekme değişince arama ve marka süzgeci sıfırlanır.
4. "+ Yeni …" düğmesi seçili sekmenin `newLabel`ı.
5. **Form (`FabricFormBox`):**
   - En üstte **Katalog** çip satırı (beş grup). Yeni kayıtta seçili sekme gelir, düzenlemede kaydınki. Perdecinin yanlış gruba girdiği kaydı taşıyabildiği yer burası.
   - Birim çipleri gruptan gelir. Grup değişince birim izinli değilse izinlinin ilkine düşer. Düzenlenen kaydın birimi izinli değilse çiplere eklenir, kayıt bozulmaz.
   - Yeni prop `lockedCategory?`: verilirse çip satırı görünmez, grup sabit (K3).
   - Başlık: yeni kayıtta grubun `newLabel`ı, düzenlemede "Kaydı Düzenle". `allowedUnits` ve `newTitle` propları kalkar.
6. `confirmRemoveFabric` metni: "Kayıt katalogdan kaldırılsın mı?". Arayüzde "Sil" değil mevcut "Kaldır" kalır, arşivdir (F7).
- Ekran bileşen testi yok; mantık saf fonksiyonlarda test edilir.

### K3 · Seçici gruba göre süzülür
1. `PricingModal`: liste, sütunlar ve son kullanılanlar `categoryForProduct(layer.type)` grubuna **ve** bugünkü birim kuralına göre süzülür. Birim kuralı (`fabricUnits`) değişmez. Tek yardımcı: `searchFabrics` ve `recentFabrics` isteğe bağlı `category` alır, iki yerde filtre kopyalanmaz.
2. Başlık: Tül/Fon/Güneşlik "1 · Kumaş Kataloğu", mekanik "1 · Mekanik Kataloğu", rustik "1 · Rustik". Boş metin: "Bu katalogda uygun kayıt yok."
3. "+ Yeni …": kumaşta "+ Yeni Kumaş", mekanikte "+ Yeni Mekanik", rustikte "+ Yeni Rustik" (başlık da "Yeni Rustik", I2). Form `lockedCategory` ile açılır, birim ürünün birimi; böylece eklenen kayıt anında seçilebilir.
4. Daha önce seçilmiş, artık başka gruptaki kayıt silinmez: satır, özet ve belge adını `id` ile okumaya devam eder.
- Test: mekanik kaydı kumaş seçicisinde yok ve tersi; rustik yalnız aksesuar + mt; son kullanılanlar süzülür.

### K4 · Ölçü ekranından katalog
1. Yeni `src/screens/catalog/CatalogModal.tsx`: tam ekrana yakın kutu (`clampWidth`, oranla), başlık "Katalog", kapat ×, gövde `CatalogPanel`. Modal açıkken ekleme, düzenleme ve kaldırma ana ekranla aynı.
2. Giriş noktaları:
   - `CanvasHeader` sağ grubunda, "Ölçüler cm"den önce **"Katalog"** düğmesi (ikon + yazı, `BUTTON_SIZE` yükseklik). Kilitli siparişte de görünür: katalog siparişe ait değil.
   - `PricingModal` katalog bölümünde "+ Yeni …" yanında **"Kataloğu Düzenle"**; modal ilgili grupla açılır. Kapanınca seçici güncel listeyi gösterir.
3. Mevcut katmanların birim fiyatı değişmez (F5); adı düzeltilirse yansır.
4. Dar genişlikte başlık şeridi sığmalı: düğme yazısı kalkıp yalnız ikon kalabilir, kesilmez. Düğmede `accessibilityLabel="Katalog"`.

### K5 · Aksesuar formunda katalogdan seçim
1. Yeni `src/components/shared/CatalogPickModal.tsx`: `category`, `title`, `onPick(fabric)`, `onClose`. Arama kutusu + kayıt satırları (`fabricLabel`, birim, birim fiyat) + "+ Yeni …" (`lockedCategory` ile form; kaydedilen seçilir). Revize L'de Ek Kalem de bunu kullanacak.
2. `AccessoryFormBox`: yeni kalemde ve düzenlemede en üstte **"Katalogdan Seç"**. Seçilince ad `fabricLabel`, birim ve birim fiyat forma kopyalanır, miktar elle kalır, `markFabricUsed` çağrılır. Form elle düzenlenebilir, serbest metin yolu aynen kalır. `OrderItem` şeması değişmez: kalem katalogdan kopya tutar, sonraki fiyat değişikliğinden etkilenmez.
3. Hediye davranışı (birim fiyat 0) aynen.

## 3. PM doğrulaması (emülatör, release)
Sürüm 5 üstüne kurulum; önce sürüm 5'te grupları farklı örnek kayıtlar hazır.
- K1: Babil (mt) Kumaş, Uclu (adet) Aksesuar; force-stop sonrası duruyor.
- K2: beş sekme; yeni kayıt doğru grupta; kaydı başka gruba taşıma; birim çipleri gruba göre.
- K3: Stor seçicisinde yalnız Mekanik, Fon'da yalnız Kumaş, rustikte yalnız Aksesuar mt; "+ Yeni Mekanik" eklenip seçiliyor.
- K4: başlık düğmesinden ve fiyat penceresinden ekle, düzenle, kaldır; panele gitmeden; seçici güncel.
- K5: aksesuar kataloğundan kalem; fiyat kopyalanmış; sonra katalog fiyatı değişince kalem aynı.

### 3a. PM doğrulaması sonucu (2026-11-03, emülatör, release)
tsc temiz, jest 1486/1486. Veri v14'e geçti. Babil yalnız rustikte kullanıldığı için kurala göre Aksesuar'a düştü (§3'teki "Babil Kumaş" beklentisi yanlıştı, kural doğru). Beş sekme, seçili sekmede yeni kayıt, gruba göre birim çipi, Stor seçicisinde yalnız Mekanik; "Kataloğu Düzenle" ve ⋮ menüsü iç içe pencerede açılıyor; aksesuar formu Uclu'yu seçince ad, adet ve 450 TL doldu. Başlık düğmesi 1280 dp'de yazılı.
Sınanmadı: kaydı başka gruba taşıma, Kaldır onayı iç içe pencerede, dar ekranda ikon kipi, sonradan fiyat değişiminde kalemin sabit kalması (kopya, jest).

## 4. Dev notları
- **K1:** `searchFabrics(fabrics, query, unit?, category?)` ve `recentFabrics(fabrics, unit, limit = 6, category?)`: kategori sona eklendi (eski çağrılar bozulmadı); iki fonksiyon tek özel `inScope` yardımcısını kullanır. `catalogSummary(fabrics, category)` ve `emptyCatalogMessage` metinleri "kayıt" oldu; `DUPLICATE_FABRIC_ERROR` "Bu kayıt katalogda zaten var." Ek yardımcılar: `catalogCategoryInfo`, `orderItemDraftFromFabric` (K5). Migration v14'ten sonra `toBe(13)` yapan eski migration/yedek testleri 14'e çekildi; test fixture'larına `category` eklendi. Yeni test: `migrationV14.test.ts`.
- **K2:** `FabricFormBox` üç değil iki yerden açılıyordu (CatalogScreen→CatalogPanel, PricingModal); K5 ile `CatalogPickModal` üçüncü oldu. `allowedUnits` ve `newTitle` kalktı. Rustik başlığı "Yeni Rustik" (I2) ve fiyat penceresindeki tek birim zorunluluğu (F6) için iki isteğe bağlı prop eklendi: `lockedUnit` (birim çipi yalnız o birim) ve `newLabelOverride` (yeni kayıt başlığı). Contract bunları saymıyordu; olmadan rustikte "adet" seçilip kayıt seçilemez kalırdı. Sol menü etiketi de "Katalog" oldu (`railItems.ts`).
- **K3:** Boş metin iki durumda da genel ("Bu katalogda uygun kayıt yok." / "Eşleşen kayıt bulunamadı."). Başlık/etiket seçimi `catalogSectionTitle` ve `catalogCategoryInfo` ile.
- **K4:** `CatalogModal` genişliği yeni `LAYOUT.catalogModal` (0,94, min 300, max 1180 = imza kutusuyla aynı), yüksekliği `CATALOG_MODAL_HEIGHT_RATIO` 0,92. Başlık şeridi darsa "Katalog" yazısı kalkar: eşik `CANVAS_HEADER_COMPACT_BELOW` = 640 dp (şeridin kendi genişliği, `onLayout`; DEV kararı, emülatörde bakılmalı). Modal PricingModal'ın kök `View`ına `FabricFormBox` yanına eklendi (aynı iç içe Modal deseni).
- **K5:** "Katalogdan Seç" yalnız `accessory` grubunu listeler (Yan Ürün Revize L). `CatalogPickModal` kontrata `visible` prop'u eklenerek yazıldı (diğer Modal bileşenleriyle aynı).
