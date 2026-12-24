# Ürün Takibi'nden Sipariş Geç (SG)

**Karar:** 2026-12-23, sahibi onayladı: panel **ve** tablet. Migration yok. Tablet tarafı 1.0.23 / kod 24'e girer. Özet'teki işe özel "Sipariş Geç" iki tarafta aynen kalır.

## 1. Ortak kural (`shared/`)
- Marka kartından tek markanın **birden çok işinin** ürünleri tek föyde toplanır.
- **Föye giren satırlar:** kartta seçili satır varsa onlar; yoksa kartta **görünen** (süzgeçten geçen) `not_ordered` satırlar. Her durumda yalnız **tamamlanmış** işlerin katman satırları.
- **Girmeyenler:** açık işin satırı, ürünü seçilmemiş satır, ek parça ve aksesuar, mağazadaki ürün. Seçime rağmen dışarıda kalan varsa önizlemede sayı ve neden yazar: "2 ürün föye girmedi: işi tamamlanmamış".
- **"Ürünü seçilmemiş" ve "Ek parça ve aksesuar" gruplarında düğme yoktur.** Gönderilecek satırı olmayan marka kartında düğme pasiftir.
- **Pasif düğmenin nedeni görünür** (PM eki; metin `shared/`da tek fonksiyondan). Panelde `title` + ekran okuyucu metni, tablette pasif görünen düğmeye dokununca kısa uyarı:
  - kartta seçim var ama hepsi açık işten: "Seçilen ürünlerin işi tamamlanmamış"
  - seçim yok, bekleyen satırlar var ama hepsi açık işte: "Bekleyen ürünlerin işi tamamlanmamış"
  - seçim yok ve bekleyen yok: "Hepsinin siparişi verilmiş. Yeniden göndermek için ürün seçin."
  - firma adı boş (panel): mevcut firma adı uyarısı.
- Zaten `ordered` / `in_production` satır **elle seçildiyse** föye girer (yeniden gönderme); durumu geriye gitmez.
- **Föy modeli:** `SupplierSheet` genişler; satırlara iş numarası gelir ("İş" sütunu: `#8`). Tek işli mevcut föyün HTML'i **bayt bayt aynı** kalır (snapshot). Müşteri adı ve fiyat modelde yoktur (tip düzeyinde).
- Satırlar iş numarasına, iş içinde siparişteki sıraya göre. Alt başlık "GG.AA.YYYY · 3 iş · 7 ürün". Dosya adı `siparis-foyu-<marka>-<GG-AA-YYYY>.pdf`.
- Satır içeriği (tip, model, ölçü, miktar, pile, detay, not) Özet'teki föyle aynı fonksiyondan gelir; ikinci bir gerçekleme yazılmaz.
- Konu ve mesaj: "Sipariş Föyü 23.12.2026" / "Merhaba, Sipariş Föyü (23.12.2026) ektedir." + firma adı.
- **"Föyü gönderdiniz mi?" → "Evet, sipariş verildi":** föydeki `not_ordered` satırlar `ordered` olur; tür farkı kalemi katmanıyla gider (`planSupplyMarks`). Uygulama anında güncel kayda bakılır: arada `ordered`dan ileri geçmiş satıra dokunulmaz. Atlanan iş mesajı ve **Geri Al** Ürün Takibi'ndeki ortak yoldan.

## 2. Panel
- Marka kartı başlığında "Tümünü seç"in yanında **"Sipariş Geç"** (yalnız yazma yetkisi varken). Firma adı boşsa pasif + mevcut uyarı metni.
- Sayfa: `/supply/sheet/:brandKey` (`companyOnly`): önizleme + Yazdır + Gönder (WhatsApp / E-posta, marka telefonu ve e-postası), Özet'teki föy sayfasıyla aynı bileşenler. Seçim adres çubuğuna yazılmaz; sayfa yenilenirse varsayılan satırlara düşer.
- Evet'ten sonra Ürün Takibi'ne, **eski süzgeçlerle** döner; sonuç mesajı ve Geri Al orada görünür. "Hayır"da önizlemede kalır.

## 3. Tablet
- Marka başlığında "Tümünü seç"in yanında "Sipariş Geç" (salt okunur hesapta yok; dokunma hedefi `TOUCH`).
- `DocumentPreviewModal` + `shareSupplierSheet` / `printSupplierSheet` (Özet'teki akışın aynısı): Paylaş'tan dönünce soru, Yazdır'da soru yok; hata olursa soru yok.
- Firma adı boşsa mevcut "Firma adı eksik" uyarısı. Çevrimdışı çalışır.
- **"Evet, sipariş verildi":** önizleme kapanır, Ürün Takibi listesine dönülür; föye giren satırların seçimi kalkar, mesaj + Geri Al alt panelde hemen görünür (panel gibi). **"Hayır":** önizleme açık, seçim aynen.
- Soru sorulmadan kapatınca Ürün Takibi listesinde, seçim korunarak kalır. Özet'teki föy akışı değişmez.

## 4. Test ve kabul
- Birim: birden çok iş, seçimli / seçimsiz, açık iş elenir, ürünsüz ve ek kalem elenir, yeniden gönderme geriye götürmez, tür farkı, arada değişen satır, marka kaydı olmayan marka (`text:`), dosya adı, tek işli snapshot değişmez, HTML'de müşteri adı ve fiyat yok.
- Mock görüntüler (`rapor/foy/`): marka kartı, önizleme (çok iş, dışarıda kalan uyarısı), sorudan sonra liste + Geri Al, A4 yazdırma; 360 / 768 / 1280.
- PM: canlıda test firmasıyla panel; emülatörde tablet (paylaş, Evet, Geri Al, çevrimdışı).
- **Sıra:** SG1 shared → SG2 panel → SG3 tablet, ayrı commit'ler.
