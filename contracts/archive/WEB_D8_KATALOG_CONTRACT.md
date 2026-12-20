# Web D8: Katalog ekranı — Contract

**Tarih:** 2026-12-20 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-20). D8a `f543b9e` + D8b `1da282e`. PM: mobile tsc temiz, jest 2864/2864, panel build + lint temiz. Canlı panel (gerçek sunucu, sahibinin hesabı) DB okumasıyla: yeni kayıt "D8 Test / Tül 1" 120,50 → `fabrics` + `fabric_prices`, renk NULL; fiyat 135 → `price_updated_at` değişti; Kaldır → `archived_at` dolu, `deleted = false`, fiyat satırı duruyor. Release APK (1.0.21, HEAD) Perde_Tablet'e: panel kaydı tablette 135 TL göründü, kaldırılınca tablette kayboldu; tablette yeni kayıt "D8 / F2" (yeniden yazılan store) → DB'de ve panelde göründü. Açık soruların PM kararı: menü yeri Kayıtlar grubunda kalır; yönetici olmayan üyeye yazma düğmeleri gizli (sunucu kuralıyla aynı); 1024 px taşma tarayıcıda denenmedi (tablo `overflow-x-auto`). Test verisi: sahibinin firmasında "D8 / F2" (aktif) ve "D8 Test" (arşivli).
**Kaynak:** Panel sırası (`panel-sira-2026-12-20`): D7 → **D8 Katalog** → Ayarlar. Beyin fırtınası 2026-12-20, sahibi PM önerilerini olduğu gibi onayladı.

Dev push etmez, uzağa uygulamaz. **Sunucu değişikliği yok. Tablet davranışı değişmez** (yalnız store mantığı shared'e taşınır, §3). Kod İngilizce, arayüz Türkçe. Contract dışı bir şey gerekirse durur, PM'e döner.

**Mock zorunlu:** elle denemeler yalnız `VITE_USE_MOCKS=true` ile, bayrak komut satırında (`.env.local`'de `false`). Tarayıcıda istek `supabase.co`'ya gidiyorsa hemen durdur.

---

## 0. Amaç

Tabletteki Katalog ekranının (`mobile/src/screens/catalog/`) panel karşılığı. Perdeci kumaş/mekanik/yan ürün/aksesuar/duvar kağıdı kayıtlarını panelden ekler, düzenler, kaldırır. Siparişe ait değildir: düzenleme tutuşu yok, yazım hemen gider (`useCompanyWrite`).

## 1. PM'in koddan doğruladıkları (yeniden araştırma gerekmez)

- Sunucu katalog yazımını bugünkü `sync_push` yolundan kabul eder: `fabrics` + `fabric_prices`, yalnız yönetici (`app.is_owner()`, "Katalogu yalnız yönetici değiştirir"; `supabase/migrations/20261218000000_web_d2.sql`). Migration gerekmez.
- Katmanın birim fiyatı siparişe kopyalanır (`layer.pricing.unitPrice`, `shared/domain/layerCalc.ts`): katalog fiyatı değişince mevcut siparişler değişmez. Panelde ek uyarı yazılmaz (tablet de yazmaz).
- `lastUsedAt` buluta gitmez (bulut `fabrics` tablosunda sütun yok). Panel onu kullanmaz, göstermez.
- Ekran mantığının saf parçaları zaten shared'de: `CATALOG_CATEGORIES`, `fabricsInCategory`, `brandsOf`, `searchFabrics`, `filterFabricsByBrand`, `emptyCatalogMessage`, `catalogSummary`, `fabricLabel`, `findDuplicateFabric` (`shared/domain/catalog.ts`).

## 2. Kapsam: tabletle bire bir

Rota `/catalog` (URL İngilizce), sol menüde "Katalog" (tabletteki yerine denk; menü sırası dev'in önerisi, raporda yazar).

1. **Sekmeler:** `CATALOG_CATEGORIES` sırasıyla beş grup. Sekme değişince arama ve marka süzgeci sıfırlanır.
2. **Üst satır:** arama kutusu ("Marka, model veya renk ara") + "+ {newLabel}" düğmesi. Başlık altında `catalogSummary` ("N kayıt · M marka").
3. **Marka çipleri:** "Tümü" + `brandsOf`; seçili marka son kaydıyla kalkarsa "Tümü"ne düşer (tablet kuralı).
4. **Tablo:** tabletteki `FabricTable` sütunları (marka, model, renk, birim, birim fiyat ve fiyat tarihi, ⋮). Satıra tıklama = Düzenle. Boş durumda `emptyCatalogMessage`.
5. **⋮ menüsü:** Düzenle · Kaldır. Kaldır onayı tabletteki metinle: başlık "Kayıt katalogdan kaldırılsın mı?", gövde "{fabricLabel} katalogdan kalkar. Önceki siparişlerde adı görünmeye devam eder." Onay = **arşiv** (`archived_at`), silme değil. Panelin mevcut onay penceresi (`useConfirm`) kullanılır.
6. **Form (yeni / düzenle):** tabletteki `FabricFormBox` alanları ve kuralları: grup, marka, model, renk (boş = `null`), birim (grubun `allowedUnits`'i, `UNIT_DISPLAY_ORDER` sırasında; yeni kayıtta `defaultUnit`), birim fiyat (`parseMoney`, boş = `null`, `0` yerine geçmez). Panelin mevcut sheet deseni (D2 formları gibi). Hata formun içinde gösterilir, girilenler kaybolmaz.
7. **Mükerrer kayıt:** aynı grup + marka + model + renk + birim varsa kayıt yapılmaz, formda Türkçe uyarı (tabletin bugün sessizce reddettiği durum; metni dev önerir, raporda yazar).
8. **Salt okunur hesap ve yönetici olmayan üye:** liste ve arama görünür; "+ Yeni", ⋮ ve satır tıklamayla form açılmaz (D2'deki kapı). Sunucu zaten reddeder; arayüz ona yol açmaz.
9. Arşivliler hiçbir yerde görünmez. Kaldırılanlar listesi / geri getirme **yok** (sahibi onayı).

## 3. Shared: yazım kuralı tek yerde

Bugün tabletin `catalogStore` içinde duran kurallar (marka/model kırpma ve boş reddi, `normalizeOptionalText`, mükerrer denetimi, `priceUpdatedAt`: yeni kayıtta fiyat varsa `at`, düzenlemede fiyat değiştiyse `at` yoksa eski değer) saf fonksiyonlara alınır (ör. `createFabric(input, existing, at, id)` / `editFabric(fabric, input, existing, at)` / `archiveFabricAt(fabric, at)`; ad ve dosya dev'in, D7e'deki `roomSave` gibi). Sonuç ayrımlı döner (ör. `{ ok: false, reason: 'empty' | 'duplicate' }`) ki panel doğru metni göstersin.

- Tablet `catalogStore` bu fonksiyonları çağırır; davranışı **değişmez** (mevcut catalog testleri değişmeden geçer).
- Panel aynı fonksiyonlardan geçip sonucu satıra çevirir (`fabrics` + `fabric_prices`, mevcut satır eşlemesi) ve `useCompanyWrite` ile yazar. Yeni yazım yolu açılmaz.

## 4. Kapsam dışı

- Katalogda düzenleme tutuşu (sahibi onayı: aynı kaydı iki cihaz aynı anda değiştirirse son yazan kazanır).
- Son kullanılanlar, Excel tarzı satır içi düzenleme, sıralama, toplu içe aktarma: görsel cila turu.
- Pile türleri, türler (variants), sözleşme maddeleri: Ayarlar turu.
- Ölçü ekranındaki katalog seçicisine "+ Yeni" eklemek.

## 5. Testler / doğrulama (dev)

1. Mobile `npx tsc --noEmit` + `npx jest` (tablet testleri değişmeden geçer). Panel `npm run build` + `npm run lint`.
2. Jest (shared): ekleme (kırpma, renk `null`, fiyat tarihi), boş marka/model reddi, mükerrer reddi (düzenlemede kendisi hariç), düzenlemede fiyat aynıysa tarih korunur / değiştiyse güncellenir, arşiv idempotent.
3. Panel: satıra çevirme testi (yeni kayıt `fabrics` + `fabric_prices` üretir; kaldırma yalnız `archived_at` yazar, `deleted` yazmaz).
4. Mock modda elle: beş sekme, arama, marka çipi; yeni kayıt → listede; düzenle (fiyat değiştir → tarih değişir); mükerrer → formda uyarı; Kaldır → listeden kalkar; salt okunur mock hesapta yazma düğmeleri yok; dar pencerede (≈1024 px) tablo taşmıyor.

## 6. Alt görevler (ayrı commit)

- **D8a** shared: §3 fonksiyonları + testler, tablet store onları kullanır.
- **D8b** panel: rota, menü, ekran, form, kaldırma, satır çevirme testi.

## 7. PM doğrulaması

1. Canlı panel (D2 Test), DB okumasıyla: panelden yeni kayıt → `fabrics` + `fabric_prices` satırı; fiyat düzenle → `price_updated_at` değişti; Kaldır → `archived_at` dolu, `deleted = false`.
2. Aynı kayıt tablette senkrondan sonra katalogda görünür / kaldırılan görünmez (güncel release APK).
3. Sonra push.
