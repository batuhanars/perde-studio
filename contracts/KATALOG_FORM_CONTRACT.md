# Kumaş Formundan "Kataloğdan Kaldır" Kalkar — Contract

**Tarih:** 2026-10-12 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** sahibi isteği (2026-10-12): "Katalog ekranında düzenleme modalında kaldırma butonuna gerek yok. Zaten satır üzerinden silebiliyoruz." `archive/KATALOG_MENU_CONTRACT.md` §2'deki "formdaki Kataloğdan Kaldır kalır" kararı bununla **değişir**.

Tek tur (F). Kapsam yalnız aşağıdaki madde.

## 1. Karar: KİLİTLİ

**F1. `FabricFormBox` düzenleme kipinde "Kataloğdan Kaldır" düğmesi kalkar.**
- Kumaş kaldırmanın tek yolu satırdaki ⋮ → "Kaldır" (`confirmRemoveFabric`, değişmez).
- Düzenleme formunda yalnız alanlar ve "Kaydet" kalır; yeni kumaş formuyla aynı alt bölüm. Başlık "Kumaşı Düzenle" aynı.
- Formdaki kaldırma ile ilgili artık kullanılmayan kod (düğme, handler, `confirmRemoveFabric` importu, doc yorumlarındaki "Kataloğdan Kaldır" anlatımı) temizlenir. `confirmRemoveFabric.ts` kalır (menü kullanıyor); doc yorumu "form ve menü" yerine yalnız menüyü anlatacak şekilde güncellenir.
- "Kumaş ve Fiyat" penceresinden açılan "+ Yeni Kumaş" formu etkilenmez (zaten yeni kayıt).

## 2. Tur F
- `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor (şu an 771); formdaki kaldırmayı test eden bir test varsa kaldırılır ve notlarda adı yazılır.
- Emülatör (dev deneyebilirse): satıra dokun → "Kumaşı Düzenle" formunda kaldırma düğmesi yok, Kaydet çalışıyor; ⋮ → Kaldır hâlâ çalışıyor.
- **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru.

## 3. PM cihaz doğrulaması (SM-X210)
Kaldırmadan kurulum; düzenleme formunda kaldırma düğmesi yok; ⋮ → Kaldır → Vazgeç. Geçerse push, arşiv.

## 4. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)
