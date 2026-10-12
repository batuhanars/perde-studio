# "Kaldır" Menü İkonu — Contract

**Tarih:** 2026-10-12 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** sahibi (2026-10-12): katalog satır menüsündeki silme ikonu uyumsuz; "Düzenle"deki kalem mantıklı, kaldırmaya da anlamlı ikon.

## Karar: KİLİTLİ
**I1.** "Kaldır" etiketli `ActionMenu` satırları `archive` ikonu yerine **`delete`** (çöp kutusu; uygulamada "Odayı Sil"de kullanılan ikon) kullanır:
- `src/screens/catalog/CatalogScreen.tsx` (kumaş satırı menüsü, "Kaldır")
- `src/screens/settings/PleatTypesCard.tsx` (pile türü menüsü, "Kaldır")

Etiket ("Kaldır"), `danger` rengi, onay ve davranış (arşiv) **değişmez**. "Arşivle" etiketli menüler (`CustomerInfoCard.tsx`, `OrderTable.tsx`) `archive` ikonunda kalır (etiketle uyumlu). Başka dosyaya dokunulmaz.

## Tur
`npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor (782). Emülatör isteğe bağlı. **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru.

## PM cihaz doğrulaması (SM-X210)
Katalog ⋮ ve Ayarlar pile ⋮: "Kaldır" yanında kırmızı çöp kutusu. Geçerse push, arşiv.

### Sonuç (PM, 2026-10-12, `9a56af2`)
Diff yalnız iki `icon` satırı; tsc temiz, jest 782/782. SM-X210: katalog ⋮ ve Ayarlar pile ⋮'da "Kaldır" yanında kırmızı çöp kutusu, "Düzenle" kalem. Geçti; push, arşiv.
