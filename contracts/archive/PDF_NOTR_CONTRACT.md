# PDF NÖTR RENK CONTRACT — belgelerde teal yerine nötr

**Tarih:** 2026-10-19 · **Durum:** BİTTİ (`d4b390e`) · **Karar sahibi:** sahibi ("Tamam yap", 2026-10-19).

Gerekçe: Teklif, imalat föyü ve sözleşme müşteriye perdecinin firmasıyla gider ve başlıkta artık onun logosu var (`archive/LOGO_CONTRACT.md`). Belgede tek renkli öğe o logo olmalı: ne bizim lacivertimiz ne eski teal. Ayrıca dolu teal bantlar siyah-beyaz yazıcıda gri bloğa dönüp beyaz yazıyı okunmaz yapıyor.

Yeni değer uydurulmaz; hepsi `tailwind.config.js`'te zaten olan nötr token'lar.

## 1. Eşleme (`src/documents/documentColors.ts`)

| Anahtar | Eski | Yeni | Kaynak token |
|---|---|---|---|
| `teal` | `#0E7C73` | `#14201F` | `text` |
| `tealDark` | `#0B5D56` | `#14201F` | `text` |
| `accentBg` | `#EAF4F3` | `#F1F4F4` | `surface.alt` |
| `accentBorder` | `#BCDCD8` | `#CFD8D9` | `line.strong` |
| `glassFill` | `#EAF4F3` | `#F1F4F4` | `surface.alt` (cam/duvar ayrımı `sketchBody` `#FCFDFD` ile korunur) |

- `teal`/`tealDark` anahtarları artık yanlış ad: anlamına göre yeniden adlandır (ör. `ink`, `accent`), bütün kullanım yerleri güncellenir.
- `renderContractHtml.ts:34` içindeki sabit `#EAF4F3` → `C.accentBg`. `src/documents/` altında başka sabit teal hex kalmaz (`grep -i` ile: `0E7C73`, `0B5D56`, `EAF4F3`, `BCDCD8`), yalnız aşağıdaki istisna.
- **Değişmeyen:** `badge.stor` (`#EAF4F3`/`#0B5D56`) — ürün tipi rozeti, uygulamadaki rozetle aynı kalır. `amber*` (eksik ölçü) ve diğer nötrler.
- Dosyanın açıklama yorumu güncellenir: vurgu rengi bilerek nötr, gerekçe bu contract.

## 2. Kabul

- `npx tsc --noEmit` temiz, `npx jest` tamamı geçer (renk sabitleyen test varsa yeni değere güncellenir, silinmez).
- PM tablette: Müşteri Teklifi, İmalat Föyü, imzalı Sözleşme PDF önizlemesinde teal yok; Genel Toplam / Kalan bantları koyu gri, yazı okunur; pencere çiziminde cam ve duvar hâlâ ayırt ediliyor.

## 3. Sonuç (2026-10-19, PM, SM-X210 release APK)

- Dev: `teal`/`tealDark` tek `accent` anahtarında birleşti (ikisi aynı değere düştüğü için). tsc temiz, jest 70 paket / 1228 test. Kalan tek teal: `badge.stor` (contract istisnası).
- Tablette: Müşteri Teklifi, İmalat Föyü (pencere çizimiyle), imzalı Sözleşme + EK — başlık çizgisi, belge başlığı, Genel Toplam / Kalan bantları koyu gri, beyaz yazı okunur; teal yok. Test verisi silindi (`pm clear`).
