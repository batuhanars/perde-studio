# Teslim Revize BI — Müşteri siparişinin adı "İş" — 2026-12-22

**Durum:** BİTTİ 2026-12-22 (PM: emülatör release APK — müşteri ekranı İŞLER/Yeni İş/Son iş, İş #8, İşi Tamamla, İş Özeti, İş tarihi, arama ipucu; Sipariş Geç ve ürün durumları aynen; panel müşteri + sipariş sayfası + imalat föyü "İş #8"; push). Açık: imalat föyünde "İŞ" üst etiketi tekrar + SİPARİŞ NOTU/SİPARİŞE DAHİL DEĞİL başlıkları imalat föyü yerleşim turuna.
**Kapsam:** tablet (`mobile/`) + panel (`panel/`) + `shared/` içindeki **kullanıcıya görünen metinler**. Kod adları (`Order`, `orders`, `/orders` rotası, dosya/fonksiyon/tip adları, i18n anahtarları) DEĞİŞMEZ. Bulut şeması değişmez, migration yok, paket yok.

## 1. Karar (sahibi, 12-22)
- Perdecinin **müşteriden aldığı sipariş**, perdecinin gördüğü her yerde **"İş"** olur (perdeci dükkânda "iş" diyor). Örnekler: Yeni Sipariş → **Yeni İş**; Sipariş Özeti → **İş Özeti**; Siparişi Tamamla/Kilitle/İptal Et → **İşi Tamamla/Kilitle/İptal Et**; Sipariş #8 → **İş #8**; SİPARİŞLER → **İŞLER**; "Sipariş tamamlandı" → "İş tamamlandı"; "Siparişe dahil" → "İşe dahil"; boş durum, onay pencereleri, hata/uyarı metinleri, bildirimler (teslim hatırlatması), arama ipuçları, rozet açıklamaları, panelde kırıntı (breadcrumb), sayfa başlıkları, menü metinleri.
- **Aynen KALIR (tedarikçi anlamı):** "Sipariş Geç", "Sipariş Föyü", "Sipariş verildi", "Sipariş edilmedi", "Tümünü Sipariş Verildi Yap", "N ürün henüz mağazada değil" vb. ürün durumu metinleri; sipariş föyündeki "Sipariş #8" (tedarikçiye gider).
- **Aynen KALIR (müşteriye giden belgeler):** Müşteri Teklifi ve Satış Sözleşmesi PDF/HTML içeriği ("Sipariş" geçen her yer), dosya adları.
- **İmalat föyü:** başlıktaki "Sipariş #N" → **"İş #N"** (perdecinin atölyesine gider). Dosya adı `imalat-foyu-<no>` aynen.

## 2. Yöntem
- Toplu bul-değiştir YOK: Türkçe ekler elle (siparişe → işe, siparişte → işte, siparişin → işin, siparişler → işler, siparişi → işi; ünlü uyumu). Her geçişte anlamı kontrol et: müşteri siparişi mi (→ İş), tedarikçiye sipariş mi (kalır), müşteriye giden belge mi (kalır).
- Yalnız kullanıcıya görünen metin. Kod yorumlarına dokunma (gürültü). Test beklentileri güncellenir; teklif ve sözleşme snapshot'ları DEĞİŞMEMELİ (değişirse dur, raporla).
- Panel: metinler `tr.json`'da; anahtar adları aynen.
- Tanıtım sitesi (`landing/`), yasal metinler, Play mağaza metni kapsam DIŞI (rapor: kaç yerde geçtiğini yaz, değiştirme).

## 3. Rapor
- **Değişen metinlerin tablosu** (eski → yeni, dosya), tablet ve panel ayrı. Kararsız kaldığın metinler ayrı listede (PM sahibine sorar).
- **Kalan "sipariş" metinleri** listesi ve neden kaldıkları (tedarikçi / müşteri belgesi).

Kurallar: push yok, migration yok, emülatör/Gradle yok, paket yok, satır sonları korunur. mobile tsc + jest, panel build + lint temiz; `panel/src/auto-imports.d.ts` geri alınır. Commit: `Teslim BI: musteri siparisi arayuzde Is` (tablet ve panel ayrı commit olabilir).

## Kabul (PM, emülatör release APK + panel)
1. Tablet: müşteri ekranı (İŞLER, Yeni İş), ölçü ekranı üst çubuğu (İş #8, İşi Tamamla), İş Özeti, kilit/iptal onayları, arşiv ve arama metinleri "İş".
2. Tablette ve panelde "Sipariş Geç", "Sipariş Föyü", ürün durumu çipleri ve "Tümünü Sipariş Verildi Yap" aynen.
3. Müşteri Teklifi ve Sözleşme PDF'i aynen ("Sipariş" geçiyor); imalat föyü "İş #8"; sipariş föyü "Sipariş #8".
4. Panel: müşteri sayfası, sipariş sayfası başlığı/kırıntı, düğmeler ve onay pencereleri "İş".
