# D7g — tuvalde perdeye tıklayınca en üstteki perde doğrudan açılır (panel + tablet)

**Durum:** DEVREDİLDİ (2026-12-20, sahibi: "önerilerin mantıklı, bu değişiklik tablette de yapılsın"; AAB hemen gönderilmez, perdeci revizeleriyle birlikte çıkar).
**Önce:** Teslim J7 (tablet `ProductQuickModal`, "Hangi perde?" listesi), Web D7c (panel `MeasureProductQuickMenu`).

## 1. Sorun

Üst üste duran perdelerde (fon / mekanik tülün üstünde) bir perdeye tıklamak önce "Hangi perde?" listesini açıyor. Sahibi: tülün kendi tıklanabilir alanı zaten var, jaluziye / fona / mekaniğe tıklayınca doğrudan o perdenin menüsü açılsın, sormaya gerek yok.

## 2. Karar

- Tıklanan noktadaki perdeler bugünkü gibi **üstten alta** bulunur (tablet `layersAtPoint`, panel `elementsFromPoint`; sıra değişmez).
- Menü **ilk (en üstteki) perdeyle doğrudan** açılır. "Hangi perde?" liste adımı kalkar.
- Noktada başka perde de varsa menü başlığının altında küçük bir geçiş satırı: **"Diğer perde:"** ve ardından noktadaki diğer perdelerin etiketleri yan yana çip olarak (üstten alta sırayla, açık olan hariç). Çipe basınca menü o perdeyle açılır; satır yine noktadaki diğer perdeleri gösterir (ilk açılan dahil). Satır yalnız noktada birden çok perde varken görünür. (Sahibine "Alttaki: …" diye anlatıldı; geçişten sonra üstteki de listelendiği için metin "Diğer perde:".)
- Geri oku: menüde artık geri yok (liste kalktı); `size` / `pricing` / `options` geri → menü (bugünkü gibi).
- Sağ panel / tablet ürün listesinden açma değişmez.

## 3. Uygulama

1. **Adım mantığı shared'e.** `mobile/src/screens/measurement/components/quickModalSteps.ts` → `shared/domain/` altına (ör. `productQuickSteps.ts`), `list` adımı çıkarılarak: `initialQuickStep(layerIds)` boşta `null`, aksi halde `{ kind: 'menu', layerId: layerIds[0] }`; `backQuickStep` menüde `null`. Ek saf yardımcı: `otherLayerIds(layerIds, activeLayerId)` (noktadaki diğer perdeler, sıra korunur). Testler taşınır + yeni davranış testleri (tek perde, çok perde → ilk, diğerleri listesi, geri). `sizeAxes` / `nextSizeAxis` de aynı dosyaya taşınabilir; tablet importları güncellenir.
2. **Tablet** `ProductQuickModal.tsx`: liste adımı ve "Hangi perde?" kalkar; menü başlığı altında "Diğer perde:" çipleri (dokunma hedefi en az `TOUCH` sabitleri, piksel sabiti yok); basınca `setStep({ kind: 'menu', layerId })`.
3. **Panel** `MeasureProductQuickMenu.vue`: aynı; shared adım fonksiyonlarını kullanır, kendi `Step` mantığını çoğaltmaz. `tr.json`: `quick.which` kalkar (başka yerde kullanılmıyorsa), `quick.otherLayer: "Diğer perde:"` eklenir. Tablette metin aynı.
4. Bileşen yorumları güncellenir (J7 / D7c "önce liste" ifadeleri).

## 4. Değişmeyenler

Hit-test geometrisi, çizim, menü içeriği (Ölçü Gir · Fiyat Gir · Seçenekler), sunucu, migration, sürüm numarası. **AAB/sürüm artırımı yok.**

## 5. Doğrulama (dev)

- `cd mobile && npx tsc --noEmit && npx jest` geçer; `cd panel && npm run build && npm run lint` temiz.
- Panel elle: yalnız mock modda (`VITE_USE_MOCKS=true`, 5173 doluysa başka port). Tül + jaluzi (ve tül + fon) olan pencerede jaluziye tıkla → doğrudan jaluzi menüsü + "Diğer perde: Tül"; çipe bas → tül menüsü; tülün açık alanına tıkla → doğrudan tül, satır yok; tek perdede satır yok.
- Tablet: emülatörü dev çalıştırmaz (PM doğrular). Dev yalnız kodu ve testleri yazar.
- Push yok. Commit'ler: `refactor: D7g ... shared`, `feat: D7g ...` (bir ya da iki). TASK.md'de D7g dev kutusu.

## 6. PM doğrulaması

Canlı panel (geçici test müşterisi, sonra silinir) + emülatörde release APK (Perde_Tablet): aynı senaryolar.
