# Katalog "Güncelleme" Başlığı — Contract

**Tarih:** 2026-10-12 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** sahibi (2026-10-12): katalog tablosundaki "Güncelleme" sütun başlığı "Güncelleme Tarihi" olsun. Sütun kalır; içerik aynı (`priceUpdatedAt`, birim fiyatın son değiştiği tarih).

## Karar: KİLİTLİ
**G1.** `src/screens/catalog/FabricTable.tsx` başlık satırında "Güncelleme" → **"Güncelleme Tarihi"** (label varyantı büyük harfe çevirir: "GÜNCELLEME TARİHİ").
- Başlık tek satırda okunur kalmalı. Bugünkü `COLUMNS.updated` oranında kesiliyorsa (`numberOfLines={1}` ile "…") dev oranı **yalnız bu sütun için** mevcut oran mantığıyla artırır, başka bir sütunu (genellikle en geniş olan model) aynı miktarda azaltır; piksel sabiti yok. Yaptığı değişikliği notlara yazar. Satırdaki tarih değeri ve diğer sütunların okunurluğu bozulmaz.
- Başka dosyaya dokunulmaz.

## Tur
`npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor (782). Emülatör (dev deneyebilirse): başlık tam okunuyor mu. **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru.

## PM cihaz doğrulaması (SM-X210)
Başlık "GÜNCELLEME TARİHİ" tek satır, kesilmiyor; sütunlar hizalı. Geçerse push, arşiv.

## Notlar (dev)
