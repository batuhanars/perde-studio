# Beklemede ve ön ödeme (BO1)

Kaynak: perdeci (2026-12-29) + sahibi onayı (2026-12-30). 1.0.43 ile, MT ve TD'nin üstüne çıkar.

## 0. Kararlar
- **Ciro ayı DEĞİŞMEZ:** tamamlanan işin tutarı, tamamlandığı güne değil işin tarihine (`orderDate`) yazılır. İş aralıkta alınıp şubatta bitse de aralık cirosudur (perdeci kararı). `isRevenueOrder`a dokunulmaz.
- Ödeme kendi alındığı güne yazılır (bugünkü gibi).

## 1. Beklemede
- Veri: `orders.on_hold_at` (timestamptz, null) + `orders.on_hold_note` (text, null, kırpılır, boş → null, en çok 200). SQLite'ta karşılığı, sıradaki şema sürümü. Yalnız ekleme; sürüm kapısı (30) yükselmez, eski istemci yazdığında alan korunur.
- Yalnız **onaylanmamış, tamamlanmamış, iptal olmayan** işte alınır. Onaylama ve iptal bekletmeyi temizler. Eski istemci bekleyen işi kilitlerse sonuç "Onaylandı"dır (rozet önceliği karşılar).
- Rozet önceliği: İptal → Tamamlandı → Onaylandı → **Beklemede** → Eksik ölçü var → Ölçü alınıyor → Taslak. Kendi tonu olur, açık + koyu temada okunur; mevcut token'lar kullanılır.
- Düğmeler: **Beklemeye Al** (kısa pencere: isteğe bağlı not, yer tutucu "Müşteri mağazaya gelecek") ve bekleyen işte **Devam Et**. Not iş özetinde rozetin yanında/altında görünür ve değiştirilebilir. Tablet, telefon, panel (tam + Sade). Yazma yetkisi, tutuş, salt okunur ve arşiv kuralları mevcut iş eylemleriyle aynı.
- Bekleyen işte ölçü, fiyat ve ödeme düzenlenebilir; bunları yapmak bekletmeyi kaldırmaz.
- Süzgeç: İşler/Müşteriler/Arşiv'de durum ayrımı olan her yerde "Beklemede" kendi seçeneği. Bekleyen iş "Açık" sayılmaya devam eder. Raporun açık iş dökümüne "Beklemede" satırı.
- Hatırlatma: bekleyen iş teslim günü listelerinde, "teslim günü yaklaşıyor/geçti" bildirimlerinde ve "sipariş edilmemiş ürün" sayımında yer almaz. Teslim tarihi silinmez. Uygulama içi listeler ve sunucu bildirimleri aynı kurala uyar.
- Not teklif, föy ve sözleşmeye basılmaz.

## 2. Kapora tarihi
- Veri: `orders.deposit_on` (date, null) + SQLite karşılığı. Kapora boşsa null.
- Kapora ilk yazıldığında varsayılan **bugün**; kapora penceresinde ödemedeki gibi tarih seçilir. Tutarı ya da türü değiştirmek tarihi değiştirmez.
- `deposit_on` null (eski kayıt, eski istemci) → `orderDate` kullanılır; eski raporlar değişmez.
- Tahsilat, muhasebe ve dışa aktarma kaporayı bu güne yazar. Satır: "Alınan Kapora · 10.12.2026" ödeme satırıyla aynı düzende; tarihi null olan eski kayıtta etiket bugünkü gibi kalır. Belgelerdeki etiket de aynı kuraldan gelir.

## 3. Fiyatı olmayan işte para
- Genel Toplam 0 ve alınan > 0 iken "Kalan -2.500 TL" yazılmaz. Kalan yerinde "2.500 TL alındı", altında "Fiyat henüz girilmedi" yazar (iş özeti, liste satırı, panel). Belgelerde Kalan satırı bu durumda "—".
- Genel Toplam > 0 ve alınan daha fazlaysa (gerçek fazla ödeme) "Fazla ödeme 500 TL" yazar, eksi işaretli Kalan hiçbir yerde görünmez. Hesabın kendisi (`money.remaining`) değişmez, yalnız gösterim; tek ortak fonksiyon.

## 4. Raporda ön ödeme
- **Alınan Ödeme** toplamı aynı kalır, altında ikiye ayrılır: **Tamamlanan işlerden** ve **Ön ödeme (iş sürüyor)**. İkisinin toplamı her zaman Alınan Ödeme'ye eşittir.
- Ayrım işin **bugünkü** durumuna göredir: iş tamamlanınca ön ödemesi "Tamamlanan işlerden"e geçer. İptal işler bugünkü gibi hiçbir rakama girmez.
- Tablet, telefon, panel ana sayfa/muhasebe. Dışa aktarmada sütun eklemek gerekiyorsa sona eklenir.

## 5. Bitti sayılması
- Saf kurallar `shared/`da, testleriyle. pgTAP: alanlar, yetki, eski istemci yazımı, bildirimlerin bekleyen işi atlaması.
- mobile tsc + jest 3 parça (en çok 2 işçi), panel lint + build + test, pgTAP. Panel yalnız mock modda (`.claude/skills/verify`), 360 / 768 / 1280, açık + koyu.
- Canlıya hiçbir şey yazılmaz, push yok. Android derleme dosyalarına ve sürüm numarasına dokunulmaz.
