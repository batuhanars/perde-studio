# Teslim Revize BF — panel: Markalar sol menüde, Katalog'un üstünde — 2026-12-22

**Durum:** DEVREDİLDİ (sahibi isteği 2026-12-22: "katalog sayfasında kayıtlar/markalar ayrımı olmasın, ayrım sidebar'da; katalogda yalnız katalog kayıtları"; ardından değişti: "Markalar sekmesini kataloğun üstüne alalım sidebar tarafında" → ayrı menü satırı, Katalog'un hemen üstünde, iç içe DEĞİL).
**Kapsam:** yalnız panel (Vue). Tablet, shared mantık, şema DEĞİŞMEZ. BC/BD'de yazılan bileşenler (`BrandsSection.vue`, `BrandFormSheet.vue`, `BrandMergeSheet.vue`) yeniden kullanılır, davranış değişmez.

1. **Katalog sayfası (`/catalog`):** "Kayıtlar | Markalar" sekmesi KALKAR. Sayfa yalnız katalog kayıtlarını gösterir (bugünkü "Kayıtlar" görünümü: katalog sekmeleri, arama, marka çipleri, tablo, Yeni Kumaş).
2. **Yeni sayfa `/brands`** (rota adı `brands`, URL İngilizce kuralı): başlık "Markalar"; bugünkü Markalar bölümü (liste + satıra tıklayınca marka bilgileri formu). Meta: `requiresAuth`, `companyOnly`, başlık anahtarı `nav.brands`.
3. **"Markaları Birleştir" düğmesi** Katalog sayfasından **Markalar sayfasına** taşınır (birleştirme marka işi). Yetki kuralı aynen (yalnız yazabilen yönetici).
4. **Sol menü:** "Markalar" kendi satırı, aynı grupta **Katalog'un hemen üstünde** (`panel/src/lib/nav.ts`'de Katalog'dan önce bir `NavItem`; iç içe/`children` YOK, girinti yok). Uygun bir lucide ikonu (ör. `Tags`), mevcut ikon kümesinden. Aktiflik mevcut desenle (iki ayrı yol, çakışma yok).
5. Sayfa başlığı / breadcrumb mevcut desenle: "Markalar".

6. Metinler `tr.json`'da; arayüz Türkçe.

Kurallar: push yok, emülatör/Gradle yok, paket yok, satır sonları korunur. Commit: `Teslim BF: ...`. `panel/`: `npm run build` + `npm run lint` temiz; `mobile/` dokunulmadığı için tsc/jest yalnız shared değiştiyse. Rapor: commit, değişen dosyalar.

## Kabul (PM, panel yerel vite)
Katalogda sekme yok, yalnız kayıtlar; sol menüde Katalog'un üstünde Markalar satırı; Markalar sayfasında liste + form + Birleştir; aktif satırlar doğru; daraltılmış mod ve dar ekran bozulmuyor.

## BF2 — Yeni Marka (sahibi 2026-12-22: "marka modülünde yeni marka ekleme yok")

1. Markalar sayfasında sağ üstte **"Yeni Marka"** düğmesi (Katalog'daki "Yeni Kumaş" deseni), yalnız yazabilen yöneticiye. Mevcut `BrandFormSheet` boş açılır: ad zorunlu + tedarikçi alanları (aynı doğrulamalar).
2. Ad kontrolü BC'deki kuralla: aynı katlanmış ad / `brand_key` eşleşmesi varsa **"Bu marka zaten var: X"** ve kayıt yok; benzer ad varsa BC'deki benzerlik uyarısı, yine de eklenebilir.
3. Kayıtsız marka geçerlidir (0 kayıt). Sunucuya brands satırı olarak gider (mevcut senkron/yazma yolu, yeni RPC yok). Tablete senkronla iner; tabletin BrandCombo'sunda seçilebilir görünür.
4. Bulut şeması değişmez. Kayıtsız markanın bulutta silinmeye ya da "kullanılmayan marka temizliği"ne takılmadığını koddan doğrula, raporda yaz.

## BF3 — Markalar tablosunda ⋮ menüsü (sahibi 2026-12-22)

Sahibi: "satıra tıklamak kimsenin aklına gelmez; her tabloda düzenleme ve silme aksiyonu olsun, ⋮ menüsüyle." PM taraması: kayıt tutan panel tablolarından yalnız Markalar'da yok (Katalog, müşteri siparişleri, arama sonuçları, aksesuarlar zaten var); salt okunur tablolar (ödeme geçmişi, cihazlar, değişiklikler, admin listeleri) kapsam dışı.

1. Markalar tablosunda son sütun ⋮ (Katalog'daki menü deseni ve bileşeni). Yalnız yazabilen yöneticiye. Satıra tıklama aynen kalır; ⋮ tıklaması satır tıklamasını tetiklemez (`@click.stop`).
2. Menü: **Düzenle** (satır tıklamasıyla aynı formu açar) · **Sil**.
3. **Sil yalnız boş markada** (sahibi kararı): kaydı (silinmemiş kumaş kaydı, arşivliler dahil mi koddan bak: brand_id'ye bağlı HER satır sayılır) olan markada Sil pasif, altında/ipucunda "Önce kayıtları başka markaya taşıyın (Markaları Birleştir)". Boş markada onaylı silme: "X markası silinsin mi?" · Sil / Vazgeç. Silme mevcut yolla (Birleştir'in markayı silerken kullandığı yumuşak silme, `deleted`), yeni RPC yok, şema değişmez. Sunucu tarafında brand_id FK silinmiş markaya bağlı satır bırakmasın: silme anında kayıt sayısı istemcide 0 olsa da bulutta kayıt varsa ne olur, koddan bak ve raporla (yarış; kabul edilebilir ise yaz).
4. Saf karar (silinebilir mi) shared'de, jest testli.
