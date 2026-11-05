# Teslim Revize AL: Tıklanabilirlik İşareti ve Logo Kenar Boşluğu — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AK (aynı sürüme girer). **Migration yok. Yeni paket yok.** Kod `mobile/` altında.

Üç commit: AL1 durum çipi, AL2 satır işareti, AL3 logo. Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz.** `app.json` ve `mobile/android` değişmez (PM'in çalışma ağacında `app.json` değişikliği var, ona dokunma, commit'e katma). Satır sonlarını koru. `git add` dosya adıyla. Contract dosyası commit edilmez. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: sahibi 11-05. "Tabloların tıklanabilir olduğunu nasıl belli ederiz" (asıl örnek: Sipariş Özeti durum çipi; öteki tablolara da uygulanır) ve "logo beyaz kutucuğun içinde küçük duruyor". Öneriler onaylandı.

## 1. AL1: Durum çipi
`screens/summary/SupplyStatusChip.tsx`: metnin sağına `MaterialIcons` `arrow-drop-down`, çip metin rengiyle. Çip açılır menü açtığı için `›` değil `▾`. Dokunma alanı küçülmez, dar ekranda metin kesilmez, sayısal sütunlar yerinden oynamaz.

**Ek (PM, emülatörde görüldü):** `in_shop` dolu `bg-primary` zemin + beyaz metin ve ok. Bugünkü açık ton `Sipariş verildi` / `İmalatta` nötründen bir bakışta ayrılmıyor. Yeni renk yok.

## 2. AL2: Bir yere götüren satırlarda `›`
1. Kural: satır dokununca başka ekran ya da form açıyorsa sağ ucunda `chevron-right` vardır ve basılıyken zemini değişir. Dokunulmayan satırda ikisi de yoktur. `⋮` varsa `›` onun solunda durur. Satıra basmak ile `⋮`e basmak ayrı kalır.
2. Tek ortak bileşen (`components/shared/RowChevron.tsx`) ve tek basılı durum tanımı; kopyalanmaz. Renk ve boyut var olan tema değerlerinden, yeni palet yok.
3. Uygulanacak yerler, kodda `onPress` varsa:
   - `screens/customers/components/OrderTable.tsx` satırları (müşteri detayı sipariş tablosu),
   - `OrderResultRow.tsx` (arama sonuçları),
   - `CustomerCard.tsx` (arşivli kartta `onPress` yok, işaret de yok),
   - `screens/catalog/FabricTable.tsx` satırları,
   - `screens/archive/ArchiveScreen.tsx` satırları, yalnız dokununca bir şey açıyorsa,
   - `screens/summary/AccessoryGroup.tsx` satırı, yalnız kilitsizken (kilitliyken `disabled`).
4. Sipariş Özeti ürün satırları dokununca bir şey açmaz: `›` eklenmez, yalnız çipleri işaretlidir.
5. Sütun düzeni oranla kalır (`orderTableLayout.ts`); işaret için yer açılır, başlık hizası korunur. Var olan yerleşim testleri güncellenir, piksel sabitli genişlik yazılmaz.

## 3. AL3: Logo kenar boşluğunu kırpma
Yükleme sırasında logonun içindeki boş kenar otomatik kırpılır. Sonuç teklif, föy, sözleşme ve sol menüde aynı logodur, ekranlarda kod değişmez.

1. Saf `lib/logoTrim.ts`: `logoTrimBounds(pixels: Uint8Array, width: number, height: number)` → `{ originX, originY, width, height } | null`. RGBA okur.
   - Boş piksel: `alpha <= 10` ya da üç kanal da `>= 245`.
   - Dolu piksellerin sınır kutusu, uzun kenarın %2'si kadar pay eklenir, görsel dışına taşmaz.
   - `null` döner: hiç dolu piksel yok; ya da kırpılacak bir şey yok (kutu görselin tamamı); ya da kutunun iki kenarı da görselin %5'inden küçük (kirlilik sayılır).
2. `documents/logoPicker.ts`: var olan küçültmeden sonra PNG base64 üzerinden Skia ile çözülür (`Skia.Data.fromBase64`, `Skia.Image.MakeImageFromEncoded`, `readPixels`, RGBA), `logoTrimBounds` çalışır, sonuç doluysa `ImageManipulator` ile kırpılıp PNG olarak yeniden kaydedilir.
3. Kırpma adımı başarısız olursa kırpılmamış logo döner, yükleme başarısız sayılmaz (`console.warn`).
4. Koyu ya da renkli zeminli logoda kenar boş sayılmaz, kırpılmaz. Kabul.
5. Kayıtlı logo kendiliğinden değişmez; perdeci yeniden yükleyince kırpılır. Migration yok.
6. Dosya başı yorumundaki "Kırpma yok" düzeltilir.

## 4. Testler
- `logoTrimBounds`: saydam kenar; beyaz kenar; kenarsız görsel `null`; tamamen boş `null`; tek küçük kirlilik `null`; asimetrik kenar ve %2 payın görsel sınırına kırpılması.
- `RowChevron` kuralının saf kısmı varsa onun testi; `orderTableLayout` testleri güncel.
- Var olan tüm testler geçer.

## 5. Dev notları
Commit'ler: AL1 `b114600`, AL2 `f4b0e23`, AL3 `0ad3bda`, AL1b `Teslim AL1b` (PM isteği: `Mağazada` çipi dolu `bg-primary` + beyaz metin/ok). Son durum: tsc temiz, jest 131 takım / 2083 test geçiyor. Emülatörde doğrulanmadı.

- **AL1:** `SupplyStatusChip`e `arrow-drop-down` (metin rengiyle), metin `shrink`, çip hâlâ `hitSlop`lu.
- **AL2:** `components/shared/RowChevron.tsx` (+ `RowChevronSpacer`) ve `rowChevronStyle.ts` (`ROW_CHEVRON_WIDTH`, `ROW_PRESSED_CLASS = 'active:bg-surface-alt'`; küçük/büyük harf farkı Windows'ta çakıştığı için `rowChevron.ts` değil). Uygulandı: `OrderTable` (›, ⋮'in solunda; başlıkta yer tutucu; Özet sütunu 24 daraldı), `OrderResultRow` aktif görünüm (arşiv görünümünde satır dokunulmaz: › yok; `computeResultColumnWidths` aktifte › sütununu düşer), `CustomerCard` (arşivli kartta › ve basılı durum yok), `FabricTable` (› ⋮'in solunda, başlıkta yer tutucu), `AccessoryGroup` (yalnız kilitsizken). Uygulanmadı: `ArchiveScreen` — satırlar `ignore` ile dokunulmaz, dokununca bir şey açmıyor. Özet ürün satırlarına › eklenmedi. `orderTableLayout.ts` sabit-piksel sütun düzenini zaten kullanıyordu; › sütunu aynı kalıpla sabit sütun olarak eklendi (yeni piksel değeri yok, `ROW_CHEVRON_WIDTH` tek kaynak). Basılı durum NativeWind `active:` varyantıyla; ilk kez kullanılıyor, cihazda görülmeli.
- **AL3:** `lib/logoTrim.ts` (+11 test). `logoPicker.ts` Skia ile çözüp `readPixels` (RGBA_8888, Unpremul) okur, `ImageManipulator.crop` ile keser; hata yakalanır, kırpılmamış logo döner. **Skia `readPixels` / `MakeImageFromEncoded` davranışı Node testinde sınanamadı** (native); yalnız saf `logoTrimBounds` testli. `readPixels`in `Uint8Array` dönüp dönmediği cihazda görülmeli (dönmezse kırpma sessizce atlanır, `null`).

## 6. PM doğrulaması (emülatör, release APK)
1. Çipte `▾` görünür, menü aynı yerde açılır, dar ekranda taşma yok (ölçülür).
2. Listelenen satırlarda `›`, basılı durum var; özet ürün satırında ve arşivli müşteri kartında yok. `⋮` hâlâ kendi menüsünü açar. Başlık hizası bozulmadı.
3. Kilitli siparişte aksesuar satırında `›` yok, çip çalışıyor.
4. Kenar boşluklu logo yeniden yüklenince sol menüde ve teklif PDF'inde belirgin büyür; kesilme yok. Saydam zeminli ve koyu zeminli logo bozulmaz.

## 7. Sahibine ve perdeciye not
Kayıtlı logo kendiliğinden büyümez: perdeci güncellemeden sonra logosunu bir kez yeniden yükler.
