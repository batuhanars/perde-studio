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
- G1 uygulandı: başlık "Güncelleme Tarihi", doc yorumundaki sütun listesi de güncellendi. `COLUMNS.updated` oranı DEĞİŞMEDİ (1.25). Emülatörde release derlemesi alınmadı; hesapla karar verildi: "GÜNCELLEME TARİHİ" 17 karakter, text-xs (12) bold büyük harf ≈ 8,2 dp/karakter ≈ 140 dp. Sütun genişliği = 1.25/7.25 × tablo genişliği (≈ 1100 dp'de ≈ 190 dp; 900 dp'ye düşse bile ≈ 155 dp), yani pay var. Cihazda kesilirse (numberOfLines=1 "…") PM bildirir, o zaman updated artırılıp model azaltılır.

### Sonuç (PM, 2026-10-12, `95e9cc3`)
Diff yalnız başlık metni + doc yorumu, oran değişmedi; tsc temiz, jest 782/782. SM-X210: "GÜNCELLEME TARİHİ" tek satır, kesilmiyor, tarih değerleriyle sağa hizalı. Geçti; push, arşiv.
