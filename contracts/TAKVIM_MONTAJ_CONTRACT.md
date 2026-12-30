# Takvimde montaj işe yazılır (TM1)

Kaynak: sahibi onayı (2026-12-30). 1.0.43 ile, MT, TD ve BO1'in üstüne çıkar.

## 0. Karar
Bir montajın tek kaydı vardır: işin montaj günü. Takvimden de girilse iş özetinden de girilse aynı alana yazılır. Elle eklenen "Montaj" randevusu artık üretilmez.

## 1. Montaj saati
- Veri: `orders.installation_time` (time, null) + SQLite karşılığı (`HH:MM` metin), sıradaki şema sürümü. YENİ migration `20270117000000_installation_time.sql`; 114-116 dosyalarına dokunulmaz. Yalnız ekleme; sürüm kapısı (30) yükselmez, eski istemci yazdığında alan korunur.
- İsteğe bağlı. Montaj günü boşsa saat de boştur (istemci kuralı + sunucu koruması).
- Montaj tarihi seçilen her yerde (iş özeti: tablet, telefon, panel tam + Sade) günün yanında saat; takvim kaydındaki saat alanıyla aynı bileşen. "Hayır, yapılmadı" ile yeni gün seçilirken saat boş başlar; "Değiştir"de mevcut saat gelir.
- Gösterim: "Montaj: 04.01.2027 · 14:00". Saat yoksa bugünkü gibi. Tek ortak biçim fonksiyonu.
- Teklif, föy ve sözleşmeye saat basılmaz.

## 2. Takvimden montaj ekleme
- Yeni Kayıt'ta "Montaj" türü durur. Seçilince: müşteri → **iş** → gün → saat. Not alanı yoktur (not işin kendisinde). Yeni müşteri ekleme düğmesi bu türde yoktur.
- Seçilebilen işler: iş özetinde montaj tarihi girilebilenlerle aynı kural (`installationSection(...).writable`) ve tamamlanmamış. Tek iş varsa seçili gelir. Satır: "İş #18 · 21.12.2026 · <durum>"; montaj günü zaten varsa "Montaj: …" da yazar ve kaydedince değişeceği söylenir.
- Açık işi yoksa: "Bu müşterinin açık işi yok." + **Diğer Olarak Ekle** düğmesi; tür "Diğer"e döner, başlık "Montaj, <müşteri adı>" dolu gelir.
- Kaydet, iş özetindeki yolla yazar (tablette yerel depo, internetsiz de çalışır; panelde `useInstallation`daki yazma ve tutuş kuralı). Başka cihaz düzenliyorsa mevcut uyarı görünür. `calendar_save` ÇAĞRILMAZ.
- Eski kayıtlar: `install` türündeki takvim kayıtları silinmez, taşınmaz; görünür, düzenlenir, yapıldı denir, silinir. Sunucu bu türü kabul etmeye devam eder (eski sürümler).

## 3. Günün listesi
- Montaj satırı (tablet, telefon Takvim + Bugün, panel takvimi + Sade): saat varsa solda randevudaki gibi, müşterinin telefonu varsa **ara** düğmesi. "Montaj bekleyen" satırlarında da ara düğmesi. Dokununca iş özeti (bugünkü gibi).
- Montajlar saatine göre sıralanır, saatsizler sonda. "Montajlar" bölümü ayrı kalır, "Randevular" bölümünün hemen üstüne gelir; Randevular'da eski montaj kayıtları ve ölçüler durur.

## 4. Bildirim
- Saati olan montaj için bir saat önce hatırlatma: mevcut `appointment_soon` türü, `order_id` dolu, dokununca iş açılır (eski ve yeni istemcide de; hedef kodunu doğrula). Başlık "14:00 Montaj · <müşteri>", gövde telefon ve adres. Aynı pencere kuralı (0-60 dk).
- Gün ya da saat değişince, iş tamamlanınca, iptal ya da arşivlenince o hatırlatma kalkar; yeni saat için yenisi üretilebilir.
- `installation_due` başlığında saat varsa yazar: "<müşteri>, montaj günü · 14:00". Yetki, abonelik süzgeci mevcut üreticiyle aynı.

## 5. Bitti sayılması
- Saf kurallar `shared/`da, testleriyle. pgTAP: alan, gün boşsa saat boş, eski istemci yazımı, bir saat kala hatırlatma, saat değişince yenilenmesi, tamamlanınca kalkması.
- mobile tsc + jest 3 parça (en çok 2 işçi), panel lint + build + test, pgTAP. Panel yalnız mock modda, 360 / 768 / 1280, açık + koyu.
- Yerel veritabanında `db reset` YAPILMAZ (örnek veri siliniyor); yeni migration mevcut veritabanına uygulanır.
- Çalışan panel sunucusu (5199) ve emülatörler PM'indir, kapatılmaz. Canlıya hiçbir şey yazılmaz, push yok. Android derleme dosyalarına ve sürüm numarasına dokunulmaz.
