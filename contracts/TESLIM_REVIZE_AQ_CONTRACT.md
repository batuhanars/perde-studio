# Teslim Revize AQ: Perde Rengi (fondaki gibi) — Contract

**Tarih:** 2026-11-13 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AP (`20ec9a9`). **Migration yok** (`options` sütunu her katmanda var, JSON). **Paket yok.** Kod `mobile/` altında.

Tek alt görev, tek commit (`Teslim AQ1: ...`). Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdeci (2026-11-13, sahibi aktardı): "Fonu ölçü ekranında renklendiriyoruz, belirgin olsun diye tül ve diğer perdeler de renklendirilsin." Yani fondaki **Renk** satırı (seçenekler panelinde `ColorPickRow`, `FonOptions.color`, çizimde `fonFillOverride`) diğer perde tiplerine de gelir. Rozet renkleriyle ilgisi yok.

## 0. Değişmeyenler — KİLİTLİ
- Fon rengi davranışı aynen (alan, seçici, dolgu).
- Renk seçilmemişse (`null`) her tipin çizimi bugünkü gibi; eski siparişler değişmeden görünür.
- Renk **metne girmez**: Sipariş Özeti, teklif, föy, sözleşme, arama metninde yok (Revize Y'deki fon kuralı). Yalnız çizimde (tuval + PDF çizimi).
- Fiyat, miktar, ek kalem: etkisiz (kural 4).
- Detay desenleri (stor çıtası, lazer, zebra bantları, dikey stor çizgileri, plise kıvrımları, jaluzi kurdelesi, motor/redüktör, tül çizgisi/toplama kıvrımı) bugünkü renk ve konumunda, yeni dolgunun **üstünde** çizilir.
- Jaluzi `ribbonColor` ve plise `frameColor` (Kasa metni) ayrı alanlar, değişmez; yeni alan onlarla karıştırılmaz.
- Kilitli siparişte seçenekler nasıl salt okunursa Renk de öyle.
- Yeni palet yok, yeni renk token'ı yok: aynı `ColorPickRow` ve aynı seçici pencere.

## 1. Kapsam (AQ1)
Renk alacak tipler: **tül, güneşlik, stor, dikey stor, zebra, tül stor, jaluzi, plise.** (Fon zaten var.) **Rustik ve duvar kağıdı almaz** (perde değil).

### Veri — `src/domain/productOptions.ts`, `src/domain/types.ts`, `src/persistence/rows.ts`
1. Her tipin seçeneğine `color: string | null` eklenir (saklanan hex, fondaki gibi). `defaultOptions` → `null`; `readOptions` → `textOrNull(source.color)`; eski JSON'da alan yoksa `null`. `normalizeOptions` rengi korur.
2. **Güneşlik** bugün seçeneksiz: `OptionsByType`'a `guneslik: GuneslikOptions { color }` eklenir, `OPTIONED_TYPES`'a girer, `GuneslikLayer.options` olur, `rows.ts` okuma/yazma yolu diğerleri gibi `parseProductOptions('guneslik', row.options)`. Yalnız renk tutan seçeneği `NULL` saklanır (boş seçenek `NULL` kuralı, L4). Güneşlik seçeneği eklenince başka bir akış (Ürün Ekle, kopyalama, yedek/geri yükleme, kilit) bozulmamalı; `hasOptions('guneslik')` değişikliğinin değdiği her yeri oku ve raporla.
3. **Çiftler:** tül stor ve plise çiftinde renk **ürün başına tek**, çiftin diğer ayarları nerede saklanıyorsa (tül storda başlangıç bölmesi `pairPart: 'tul'`) orada; iki bölme de onu okur. Plise çiftinde bugün seçenek nasıl paylaşılıyorsa aynı yol.
4. **Çoklu tül / çoklu güneşlik:** her katmanın kendi rengi.
5. `optionsSummary` ve belge metinleri rengi yazmaz (test).

### Seçenekler paneli — `ProductOptionsContent.tsx`
6. Her kapsamdaki tipin seçenek bloğunun **en üstüne** `ColorPickRow title="Renk"`, `dialogTitle` = `"<Görünen ad> Rengi"` (Tül Rengi, Güneşlik Rengi, Stor Rengi, Dikey Stor Rengi, Zebra Rengi, Tül Stor Rengi, Jaluzi Rengi, Plise Rengi; görünen ad koddaki mevcut ürün adı kaynağından, yeniden yazılmaz). Fondaki satırla birebir aynı bileşen. Güneşlik için yeni blok yalnız bu satır.

### Çizim — tuval (`ProductLayerShapes.tsx`) ve PDF (`documents/sketchLayersSvg.ts`)
7. `fonFillOverride` genelleşir: `layerFillOverride(placement)` = kapsamdaki tipte `options.color ?? null`, diğerlerinde `null`. Fon onu kullanır; ad değişikliği tüm çağrılarda. Tuval ve PDF **aynı fonksiyonu** okur (bire bir kuralı).
8. Dolgunun yerine geçtiği yer:
   - **Tül:** gövde dolgusu (`plainFill`, toplamalı tülde kanat dolgusu). Mevcut tül saydamlığı (`CURTAIN_OPACITY` / tuvaldeki karşılığı) aynen uygulanır, cam alttan görünmeye devam eder. Tül çizgileri değişmez.
   - **Güneşlik:** `guneslikFill` yerine.
   - **Mekanikler** (stor, dikey stor, zebra, jaluzi, plise): `boxBase(...).fill` yerine. Kenar (`border`) değişmez.
   - **Tül stor:** stor bölmesinin dolgusu renk; tül bölmesi tül gibi (renk + tül saydamlığı).
9. Etiket okunurluğu: koyu renkte (Siyah, Antrasit, Lacivert, Bordo) etiket ve ölçü metni okunur kalmalı. Mekanik etiketlerindeki mevcut beyaz kontur (`labelHalo`, Revize Z) yeterliyse dokunma; tül/güneşlik etiketi koyu zeminde okunmuyorsa aynı mevcut konturu kullan, yeni renk açma. Ne yaptığını raporla.

## 2. Testler
10. Her kapsamdaki tip: `parseProductOptions` eski JSON (alan yok) → `color: null`; dolu hex korunur; bozuk değer → `null`.
11. Güneşlik: seçeneksiz eski satır (`options NULL`) okunur, renk yazılıp okunur (rows gidiş-dönüş); renk boşsa `NULL` saklanır.
12. `layerFillOverride`: her tipte renk varsa o hex, yoksa `null`; rustik/duvar kağıdında her zaman `null`.
13. PDF SVG: renkli stor ve renkli tülde `fill="<hex>"` var, renksizde bugünkü token. Tül renkli dolgu saydamlık grubunun içinde.
14. Özet/belge metninde renk adı ya da hex yok.
15. Tül stor ve plise çifti: tek renk iki bölmede okunur.

## 3. Kabul (PM emülatörde)
- Tül, güneşlik, stor, zebra, dikey stor, jaluzi, plise, tül storda Renk satırı fondaki gibi açılır; seçilen renk tuvalde dolguya geçer, desen üstte kalır, tülde cam görünür.
- Bir pencerede fon + tül + güneşlik üç farklı renkle ayırt edilir.
- Koyu renkte etiket okunur.
- Teklif + föy PDF çizimi tuvalle aynı renkte; metinde renk yok.
- Uygulama kapatılıp açılınca renkler kalır; eski sipariş değişmeden açılır; kilitli siparişte Renk salt okunur.

## 4. Rapor
Commit hash, değişen dosyalar, test sayısı, §1/2 `hasOptions('guneslik')` etki listesi, §1/9 etiket kararı, contract dışı gözlem.
