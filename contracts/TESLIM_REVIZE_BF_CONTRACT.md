# Teslim Revize BF — panel: Markalar sol menüde, Katalog altında — 2026-12-22

**Durum:** DEVREDİLDİ (sahibi isteği 2026-12-22: "katalog sayfasında kayıtlar/markalar ayrımı olmasın, ayrım sidebar'da; Katalog altında Markalar; katalogda yalnız katalog kayıtları").
**Kapsam:** yalnız panel (Vue). Tablet, shared mantık, şema DEĞİŞMEZ. BC/BD'de yazılan bileşenler (`BrandsSection.vue`, `BrandFormSheet.vue`, `BrandMergeSheet.vue`) yeniden kullanılır, davranış değişmez.

1. **Katalog sayfası (`/catalog`):** "Kayıtlar | Markalar" sekmesi KALKAR. Sayfa yalnız katalog kayıtlarını gösterir (bugünkü "Kayıtlar" görünümü: katalog sekmeleri, arama, marka çipleri, tablo, Yeni Kumaş).
2. **Yeni sayfa `/catalog/brands`** (rota adı `brands`, URL İngilizce kuralı): başlık "Markalar"; bugünkü Markalar bölümü (liste + satıra tıklayınca marka bilgileri formu). Meta: `requiresAuth`, `companyOnly`, başlık anahtarı `nav.brands`.
3. **"Markaları Birleştir" düğmesi** Katalog sayfasından **Markalar sayfasına** taşınır (birleştirme marka işi). Yetki kuralı aynen (yalnız yazabilen yönetici).
4. **Sol menü:** "Markalar" Katalog'un **alt satırı** olarak, girintili, Katalog'un hemen altında. `panel/src/lib/nav.ts`'de `NavItem`e isteğe bağlı `children?: NavItem[]` eklenir; `AppSidebar.vue` çocukları girintili, daha küçük satır olarak çizer (her zaman açık; açılır/kapanır menü YOK). Aktiflik: `/catalog` yalnız Katalog satırını, `/catalog/brands` yalnız Markalar satırını aktif gösterir (Katalog'un önek eşleşmesi Markalar'da Katalog'u da yakmasın). Kenar çubuğu daraltılmış (ikon) modda çocuk satırı kendi ikonuyla görünür ya da gizlenir — mevcut daraltma deseni neyse ona uygun, raporda yaz. Mobil menüde de aynı.
5. Breadcrumb / sayfa başlığı mevcut desenle: "Katalog › Markalar" (breadcrumb deseni varsa).
6. Metinler `tr.json`'da; arayüz Türkçe.

Kurallar: push yok, emülatör/Gradle yok, paket yok, satır sonları korunur. Commit: `Teslim BF: ...`. `panel/`: `npm run build` + `npm run lint` temiz; `mobile/` dokunulmadığı için tsc/jest yalnız shared değiştiyse. Rapor: commit, değişen dosyalar, daraltılmış mod kararı.

## Kabul (PM, panel yerel vite)
Katalogda sekme yok, yalnız kayıtlar; sol menüde Katalog altında girintili Markalar; Markalar sayfasında liste + form + Birleştir; aktif satırlar doğru; daraltılmış mod ve dar ekran bozulmuyor.
