# Teslim Revize BD — marka ekranları küçük düzeltme — 2026-12-22

**Durum:** BİTTİ 2026-12-22 (be44acc, emülatör + panel doğrulandı).
**Kaynak:** BC PM doğrulaması (`contracts/archive/TESLIM_REVIZE_BC_CONTRACT.md`, TASK.md BC notu). Şema yok, yeni davranış yok; yalnız iki gösterim kusuru. Tablet + panel birlikte.

1. **Birleştirme önizleme sayısı:** "N kayıt 'X' markasına taşınacak." cümlesinde N yalnız **katılan markaların** kayıtları olmalı; kalan markanın kendi kayıtları sayılmaz. Örnek: TabletBB (1) + TabletBX (1), kalan TabletBB → "1 kayıt 'TabletBB' markasına taşınacak." Kalan ad değişince sayı yeniden hesaplanır. Hesap `shared/domain/brand.ts` birleştirme planında (iki yüz aynı sayıyı göstersin), testli.
2. **"Bu marka zaten var: X" yazısı:** kullanıcı listeden mevcut markayı SEÇTİYSE ya da alandaki metin markanın adıyla birebir aynıysa (seçimden sonra alan "TabletBB" olur) bu yazı gösterilmez. Yalnız farklı yazılış (ör. "tablet-bb") mevcut markaya düştüğünde görünür. Tablet `BrandCombo` + panel `BrandCombo.vue`. Testli (tablet ekran testi).

Kurallar: push yok, emülatör/Gradle yok, paket yok, satır sonları korunur. Commit: `Teslim BD: ...`; `mobile/` tsc + jest, `panel/` build + lint temiz. Rapor: commit, değişen dosyalar, test sayısı önce → sonra.
