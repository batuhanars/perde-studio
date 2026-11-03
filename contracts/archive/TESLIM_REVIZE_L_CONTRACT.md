# Teslim Revize L: Yeni Ürünler, Seçenekler, Ek Kalem — Contract

**Tarih:** 2026-11-03 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize K. **Migration: v15 (`product_layers` yeniden kurulur).** Kod `mobile/` altında.

Her iş ayrı commit (`Teslim L1: ...` …). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, sürüm artırmaz.** Satır sonlarını koru. Kod İngilizce; arayüz metni tam Türkçe; `ProductType` değerleri esnaf terimi, ASCII.

Kaynak: vault `perde-app-gorusme-2026-11-03-usta.md` §Ürünler. Dört turun üçüncüsü. Tablette gerçek veri var: migration veriyi korur.

## 1. Ne var, ne yok
**Var:** L1 migration + tipler · L2 dört yeni ürün · L3 bitişik bölmeler · L4 seçenek modeli · L5 Seçenekler arayüzü · L6 Ek Kalem · L7 özet ve belge.
**Yok (Revize M):** yeni desenler ve çizimler, motor silindiri, lazer, kurdele, çıta, plise tür çizimleri, fon süsleri ve renk çizimi, toplama halkası, orta fon, fon sınırının kalkması. Burada yeni mekanikler düz kutu, duvar kağıdı düz panel çizilir. Yuvarlama ve minimum kuralı yok.

## 2. Kararlar — KİLİTLİ

### L1 · Migration v15 + tipler
1. `ProductType`a eklenir: `'dikey_stor' | 'zebra' | 'tul_stor' | 'duvar_kagidi'`. `MechanicalProductType` = stor, dikey_stor, zebra, tul_stor, jaluzi, plise. **Tek kaynak:** `src/domain/productTypes.ts` (RN import etmez): `MECHANICAL_TYPES`, `PRODUCT_TYPES` (`type`, `label`, `group: 'fabric' | 'mechanical' | 'other'`). `theme/mechanicalRows.isMechanicalType`, `isMechanicalLayer`, `quantityUnit`, `ProductPicker`in yerel dizisi, `PRODUCT_TYPES` hepsi buradan okur; tekrar eden liste kalmaz.
2. Etiketler: Dikey Stor, Zebra, Tül Stor, Duvar Kağıdı. Birim: yeni mekanikler ve duvar kağıdı `m2`, öneri `genişlik × yükseklik / 10000`. `categoryForProduct`: yeni mekanikler `mechanical`, `duvar_kagidi` `wallpaper`. `CATALOG_CATEGORIES.wallpaper.allowedUnits` yalnız `m2` (adet kaydı seçilemiyordu).
3. **SCHEMA_V15**, V11 kalıbında tablo yeniden kurma, tek işlemde:
   - İlk satır `PRAGMA defer_foreign_keys = ON;` (`rustik_attachments.id` ve `rustik_layer_id` `product_layers`a bağlı; `DROP TABLE` örtük silme yapar, kısıt commit'e ertelenmeli). Bütün sütunlar kopyalanır: `quantity_unit`, `included`, `chain_side` dahil.
   - Yeni sütunlar: `options TEXT` (JSON, `NULL` = seçim yok), `pair_id TEXT`, `pair_part TEXT CHECK (pair_part IN ('upper','lower','tul','stor'))`.
   - CHECK'ler: `type` yeni değerlerle; `(type = 'fon') = (side IS NOT NULL)` aynen; `segment_id` mekanik **ve fon** için serbest (M'de orta fon); `chain_side` yalnız mekanik.
   - Yeni tablo `layer_addons`: `id` PK, `firm_id`, `layer_id` FK `product_layers`, `sort_index`, `name` NOT NULL, `unit` CHECK (`mt`,`m2`,`adet`), `quantity REAL`, `unit_price REAL`, `source` CHECK (`manual`,`drive`), `updated_at`, `deleted`; `layer_id` indeksi.
4. `rows.ts`, `diff.ts`, `loadAll.ts`, `backup.ts` yeni sütun ve tabloyu taşır (`rustik_attachments` deseni). Mevcut satırlarda hepsi `NULL`/boş.
- Test (`migrationV15.test.ts`): rustik ataması ve bütün eski sütunlar korunuyor; kilitli sipariş değişmiyor; yeni tip yazılıyor; v12 ve v14 yedeğinden geri yükleme; JSON gidiş-dönüş. Test motoru FK'yi gerçek uyguluyor mu kontrol et, uygulamıyorsa açık yaz; PM emülatörde sınayacak.

### L2 · Dört yeni ürün
1. `createMechanical` yeni tipleri destekler; cam bağlama, satır, dilim, "Boş camların hepsine" mevcut kuralla. `createWallpaper()`: `DuvarKagidiLayer { type: 'duvar_kagidi', width, height, pricing, note, included }`, parçaya bağlı değil, pencere başına sınır yok. Ölçüsü `isMeasuredProduct`e girer (eksik sayılır). Yerleşimi güneşlik gibi tam gövde paneli, güneşliğin altında çizilir; etiket sütununa girer.
2. **`ProductPicker`:** başlık "Ürün Ekle"; üç grup başlıklı: Kumaş (Tül, Fon, Güneşlik), Mekanik (Stor, Dikey Stor, Zebra, Tül Stor, Jaluzi, Plise), Diğer (Rustik, Duvar Kağıdı). Dokununca eklenir (fon ve rustik bugünkü ara adımla). Panel: bölüm "Ürünler", düğme "+ Ürün Ekle". Dar ekranda sarar.
3. `hasChain`: stor, dikey_stor, zebra, jaluzi, tul_stor evet; plise hayır.
4. `BADGE_CLASSES`, `layerCanvasNames`, özet ve belge rozetleri yeni tiplerde mevcut renk tokenlarıyla; yeni renk açılmaz.
5. Rustik ataması (`isRustikAttachable`) değişmez.

### L3 · Bitişik bölmeler (çiftli plise, tül stor)
Tek karede iki katman; **her bölmenin kendi ölçüsü, kataloğu, fiyatı, notu ve "Siparişe dahil"i** var.
1. `MechanicalLayer.pairId: string | null`, `pairPart: PairPart | null`. Yardımcılar `product.ts`te: `pairedLayer(layers, layer)`, `isPairStart(layer)` (ilk bölme: `upper`, `tul`).
2. **Tül Stor** eklenince iki katman doğar: `tul`, `stor` (ikisi `tul_stor`, aynı cam). **Çiftli plise:** plise türü "Çiftli Sistem" seçilince ikinci katman doğar (`upper` mevcut, `lower` yeni). Tür başka seçilince `lower` silinir: ölçü, fiyat, ek kalem girilmişse önce onay ("Alt bölme silinsin mi?"), boşsa sessiz.
3. Ekleme, silme, cam değiştirme, `relocateMechanicals` çifte birlikte uygulanır; tek bölme silinemez, silme ikisini götürür. Geri al tek adım.
4. **Yerleşim:** `mechanicalSlotNeeds`, `mechanicalRows` ve dilimleme çifti **tek dilim** sayar. Çiftli plise: aynı dilimde üst yarı ve alt yarı kutu (`pair_part`a göre). Tül stor: iki katman aynı kutu; çizimde stor üstte, tül altta görünür kutu kuralıyla. Etiket yalnız `isPairStart` katmanında, ad "Plise 1" / "Tül Stor 1".
5. **Etiketler** (`productLayerLabels`): "Plise 1 · Üst", "Plise 1 · Alt", "Tül Stor 1 · Tül", "Tül Stor 1 · Stor". Numara çift başına bir kez artar.
6. J7 isabet: çiftli pliste dokunulan yarı doğrudan açılır; tül storda iki katman da isabet eder, "Hangi perde?" listesi çıkar.
7. Zincir: tül stor iki bölmede ayrı (ileride iki zincir çizilir). Plisede yok.
8. Kasa rengi çiftli pliste ortak (L4): birine yazılan ikisine yazılır.

### L4 · Seçenek modeli
`src/domain/productOptions.ts` (saf). Katmanda `options: ProductOptions` (tipe göre birleşim), kaydedilmemişse varsayılan. Saklama JSON; `parseProductOptions(type, text)` bozuk ya da eksik veride varsayılana düşer, patlamaz. Boş seçim `null`.

```ts
type DriveKind = 'manual' | 'reducer' | 'automation' | 'motor';
type MotorPower = 'rechargeable' | 'electric';
interface DriveOptions { kind: DriveKind | null; power: MotorPower | null; side: CurtainSide | null; }

JaluziOptions   { material: 'metal'|'wood'|'fabric'|null; variant: string|null; drive; ribbon: boolean; zigil: boolean|null }
StorOptions     { drive; slatCount: number; laser: boolean }
ZebraOptions    { drive }
DikeyStorOptions{ opening: 'left'|'right'|'center'|null; drive; laser: boolean }
PliseOptions    { kind: 'screwed'|'adhesive'|'slim'|'double'|'hook'|'portray'|null; frameColor: string|null }
TulOptions      { gather: 'left'|'right'|'both'|null }
FonOptions      { color: string|null; gather: boolean; border: CurtainSide|null; fringe: CurtainSide|null; pompom: CurtainSide|null }
```
Güneşlik, rustik, duvar kağıdı, tül stor: seçenek yok.

**Tek kural tablosu, saf fonksiyonlar:**
- `jaluziVariants(material)`: metal 16, 25, 50 mm; wood 16, 25, 50, 65 mm; fabric Fiberglas, Picasso, Silüet. `variant` saklanan değer görünen metnin kendisi.
- `driveChoices(layer)`: jaluzi metal ya da seçimsiz `[]`; wood manual, reducer, automation, motor; fabric reducer, automation, motor. stor, zebra, dikey_stor: manual, motor.
- `needsPower(kind)`: automation, motor. `needsSide(kind)`: reducer, automation, motor.
- Üst seçim değişince artık geçersiz alt seçimler temizlenir (`normalizeOptions`): malzeme değişince variant ve drive; drive değişince power, side. Seçili çipe tekrar dokunmak `null` yapar.
- **Zincir:** `effectiveChainSide` yalnız `hasChain` **ve** `drive.kind` `null` ya da `manual` iken zinciri döner. Saklı `chain_side`e dokunulmaz. Metal jaluzide blok yok, zincir yönü kalır.
- `optionsSummary(layer): string | null`: "Ahşap · 25 mm · Motor · Şarjlı · Sağ · Kurdele · Zıgıl". Etiketler tek tabloda.
- Store: `setLayerOptions(windowId, layerId, patch)`; `normalizeOptions`ten geçer; kilitli sipariş no-op; geri al çalışır.
- **Fon renk paleti** sabit 16 renk (`FON_COLORS`, hex + ad, `theme/`): perde kataloglarında yaygın nötr ve toprak tonları, Beyaz, Krem, Bej, Gri, Antrasit, Siyah, Kahve, Hardal, Bordo, Kırmızı, Pudra, Mor, Lacivert, Mavi, Yeşil, Haki. Saklanan hex.
- Test: her kural, normalizasyon, bozuk JSON, özet metni, zincir etkisi.

### L5 · Seçenekler arayüzü
1. Yeni `ProductOptionsContent.tsx`: tek ekran, çip satırları; üst seçim yapılınca alt satır belirir. Satırlar türe göre:
   - **Jaluzi:** Malzeme (Metal, Ahşap, Kumaş) → mm ya da tür → Çalışma şekli → Motor gücü (Şarjlı, Elektrikli) → Yön (Sol, Sağ) · Kurdele anahtarı · Zıgıl (Evet, Hayır).
   - **Stor:** Çalışma şekli → güç → yön · Çıta adedi (− sayı +, en az 0, üst sınır yok) · Lazer Kesim anahtarı.
   - **Zebra:** Çalışma şekli → güç → yön.
   - **Dikey Stor:** Açılma (Sola, Sağa, Ortadan) · Çalışma şekli → güç → yön · Lazer Kesim.
   - **Plise:** Tür (Vidalı, Yapışkanlı, Slim, Çiftli Sistem, Kancalı, Portray) · Kasa rengi metin kutusu (`normalizeOptionalText`, `allowFontScaling={false}`).
   - **Tül:** Toplama (Sol, Sağ, Sol + Sağ).
   - **Fon:** Renk (16 daire, seçili halkalı, tekrar dokununca boş) · Toplama anahtarı · Bordür, Saçak, Bulyon: her biri Sol / Sağ çip çifti, seçili tekrar dokununca kalkar.
   Dokunma en az `TOUCH.rowMin`. Kaydırılabilir. Değişiklik anında yazılır, "Tamam" yalnız kapatır.
2. Yeni `ProductOptionsModal.tsx` sarmalar. Girişler:
   - `ProductRow`: "Seçenekler" düğmesi; altında `optionsSummary` (varsa). Seçeneği olmayan üründe yok. Kilitliyken düğme yok, özet görünür.
   - `ProductQuickModal` menüsüne üçüncü düğme **Seçenekler**, altında özet ya da "Seçilmedi". Adım `options`; geri oku menüye döner. Seçeneği olmayan üründe yok. `quickModalSteps` güncellenir.
3. `ProductRow`daki zincir çipleri `effectiveChainSide` koşuluyla: motor seçiliyse görünmez.

### L6 · Ek Kalem
1. `LayerAddon { id, name, unit, quantity, unitPrice, source }`; `ProductLayer` tamamında `addons: LayerAddon[]`. Tutar `lineTotal`. Yeni `layerTotal(layer)`: katman + ek kalemler, her `null` satır toplama girmez.
2. Store: `addLayerAddon`, `updateLayerAddon`, `removeLayerAddon`; kilitli no-op; geri al. Çift silinince ek kalemleri de gider.
3. **Motor satırı:** `drive.kind` `motor` ya da `automation` olunca `setLayerOptions` tek `source: 'drive'` kalem kurar: ad "Motor · Şarjlı" / "Otomasyon · Elektrikli", `adet`, miktar 1, birim fiyat boş. Güç değişince ad güncellenir, fiyat kalır. Başka çalışma şekline geçince `drive` kalemi silinir. Redüktörde satır yok.
4. **Arayüz:** `PricingModal` sağ sütununda "Ek Kalemler" bölümü: satırlar (ad, miktar × fiyat, ⋮ Düzenle/Kaldır) + "+ Ek Kalem". Form: `AccessoryFormBox`un alanları ortak bileşene çıkarılır (`LineItemFormBox`: başlık, başlangıç değerleri, `category`, `onSave`), iki yer onu kullanır. "Katalogdan Seç" `category: 'side_product'`.
5. Para: `orderMoney`, oda ara toplamı ve `missingPriceCount` ek kalemleri içerir; birim fiyatı boş `drive` kalemi "fiyatı eksik" sayılır. `included: false` katmanın ek kalemi de girmez, "Siparişe dahil değil" kartında görünür.
- Test: tutar zinciri, motor satırı yaşam döngüsü, kilit, dahil değil, geri al.

### L7 · Özet ve belge
1. `orderSummaryRows`, `orderSummaryNotIncluded`: katman satırının altına ek kalem satırları ("Stor 1 · Motor · Şarjlı"). Satır etiketine `optionsSummary` **eklenmez**; `SummaryRow.options` ayrı alan, `RoomGroupCard` kumaş adının altında ikincil metin.
2. `document.ts`: `DocLine.options: string | null` iki belgede basılır (imalat föyü için şart); ek kalemler ayrı satır, ölçü "—", föyde fiyatsız. Kasa rengi, zıgıl ve toplama böylece imalata gider.
3. `archiveSearch`, `missing`, `contract` özetleri yeni tipleri bozmadan çalışır; arama dizinine `optionsSummary` girmez.

## 3. PM doğrulaması (emülatör, release)
Rustikli eski sipariş üstüne kurulum: atamalar duruyor. Dört yeni ürün eklenip force-stop sonrası duruyor. Çiftli plise ve tül stor: iki satır, ayrı ölçü ve fiyat, tek silme; çiftli tür kaldırma onayı. Jaluzi ağacı üç malzemede; metal blok yok. Motor seçilince fiyat satırı açılıyor, manuelde kalkıyor, tutar toplamda. Özet ve föyde seçenek metni. Kilitli sipariş.

### 3a. PM doğrulaması sonucu (2026-11-03, emülatör, release)
tsc temiz, jest 1572/1572. v14 → v15 Android'de hatasız: eski siparişte rustik atamaları ve ölçüler duruyor. Ürün Ekle üç grup. Jaluzi ağacı (Ahşap → 25 mm → Motor → Şarjlı → Sağ, Kurdele, Zıgıl), zincir motorda gizli, Ek Kalemler'de "Motor · Şarjlı". Tül stor iki satır, tek kutu. Çiftli plise iki yarı, kasa rengi ortak, alt yarıya dokununca doğrudan "Plise 1 · Alt". Force-stop sonrası hepsi duruyor. Özet: seçenek metni ve ek kalem satırı.
Sınanmadı: PDF ve föy (Revize M sonunda), çift silme ve cam değiştirme, tür kaldırma onayı, kumaş jaluzi, duvar kağıdı (jest).

## 4. Dev notları

(Dev, 2026-11-03; Sonnet) Varsayımlar ve sapmalar:
- **FK / migration v15:** `PRAGMA defer_foreign_keys = ON` tek başına YETMEDİ. `node:sqlite` (gerçek SQLite, FK açık) ile ölçüldü: `rustik_attachments` doluyken `DROP TABLE product_layers` ertelenmiş FK sayacını artırıyor, aynı adla yeni tablo gelse de COMMIT "FOREIGN KEY constraint failed" ile patladı. Çözüm: atamalar `CREATE TEMP TABLE ... AS SELECT` ile alınıp silinir, tablo kurulur, atamalar aynen geri konur (`defer_foreign_keys` satırı yine ilk satır). Android SQLite'ta davranış sınanmadı, PM emülatörde sınayacak (rustik atamalı eski sipariş üstüne kurulum). `foreign_key_check` testte boş.
- v15 CHECK: `segment_id` mekanik (6) + fon için serbest; `chain_side` yalnız mekanik (6). `pair_id`/`pair_part` arasında karşılıklı CHECK koymadım (yalnız `pair_part` değer CHECK'i).
- `ProductType`, `MECHANICAL_TYPES`, `PRODUCT_TYPES` (group), `PairPart` `domain/productTypes.ts`te; `types.ts` yeniden dışa açar. `PRODUCT_TYPES` düz sırası eski sırayı korur (Rustik mekaniklerden önce); seçici grupları `group` süzmesiyle. `MechanicalLayer` artık tipe göre ayrık birleşim (`options` tipe özel). Rozet sınıfları `theme/typeBadge.ts`te ortaklaştı (ProductRow ve RoomGroupCard kopyaları kalktı); stor ailesi stor rengi, duvar kağıdı/jaluzi/güneşlik/rustik nötr.
- Duvar kağıdı: "güneşliğin altında çizilir" = çizim sırasında en altta (z), etiketi etiket sütununda tül, güneşlik, duvar kağıdı sırasıyla. Rengi mevcut duvar dolgusu (`wallFill`); `DOC_COLORS.wallFill` aynı değerle eklendi (yeni renk yok). `CATALOG_CATEGORIES.wallpaper.allowedUnits` yalnız `m2` (eski test güncellendi).
- Çift (L3): izleyici bölme (`lower`, `stor`) `mechanicalRows`ten çıkarıldı (tek dilim/satır), yerleşim başlangıçtan okunur; izleyiciye `labelHidden`. Çiftli plise yarılar arasında boşluksuz iki yarı kutu. Tül storda iki kutu aynı dikdörtgen, stor sonra (üstte) çizilir. Panel sırasında çift tek birim, içinde ilk bölme önce. Yetim izleyici bölme (olmaması gereken) çizilmez, çökmez. İzleyicinin not işareti başlangıçtan ayrı (etiket satırı hizası).
- Çiftli pliseden çıkış: kalan bölme çiftsiz olur; tür alt bölmeden değiştirilirse alt bölme (kendisi) silinir. Onay ("Alt bölme silinsin mi?") yalnız `layerHasEnteredData` (ölçü, kumaş, birim fiyat, elle miktar, not, ek kalem) doluysa.
- Seçenek: `zigil` Hayır özette "Zıgıl Yok"; dikey stor açılma özette "Sola/Sağa/Ortadan Açılır"; çıta "N Çıta"; plise kasa "Kasa: <metin>"; fon renk adı palete göre. Boş/varsayılan seçenek `options` sütununda `NULL`. Malzeme değişince tür + çalışma şekli sıfırlanır (aynı yamada verilirse kalır). `effectiveChainSide` saf `canHaveChain` üstünden; PDF çizim modeli seçenek taşımadığından `layerDrive` `options` yoksa `null` döner.
- Motor satırı yalnız çalışma şekli (tür/güç) DEĞİŞİNCE kurulur/güncellenir; ustanın sildiği satır ilgisiz bir seçenekle geri gelmez. Satır listenin başına konur.
- Ek kalem toplamı: `layerTotal` (null satır 0 sayılmaz, toplamdan düşer), `layerMissingPriceCount` (katman + ek kalem null satır sayısı). Özet ve belge ek kalem satırı etiketi "Stor 1 · Motor · Şarjlı" (zincir eki yok). `SummaryRow`a `options` ve `addonId` alanları geldi. `PricingModal` alt özeti yalnız katmanın kendi satırını gösterir (ek kalem toplamı orada yok).
- Seçenekler penceresinde "Kasa rengi" metni odak kaybında ve pencere kapanırken yazılır (tuş vuruşu başına geri al adımı oluşmasın).
- Eski satır sonu: çalışma ağacında bazı dosyalar CRLF, bazıları LF; indeks LF, commit'te fark yok.
