# Tablet ve telefonda işlem mesajı (IM1)

Kaynak: sahibi onayı (2026-12-30). 1.0.43 ile. Yalnız `mobile/`; veri ve sunucu değişmez.

## 0. Karar
Başarılı işlemden sonra altta kısa bir mesaj çıkar, kendiliğinden kaybolur; "Tamam"a basmak gerekmez. Onay soruları ve hata uyarıları (`Alert`) olduğu gibi kalır.

## 1. Davranış
- Tek bileşen, kökte bir kez; `showMessage(text)` benzeri tek giriş. Yeni paket eklenmez.
- 2,5 sn görünür. Yenisi gelirse öncekinin yerine geçer, sıra birikmez. Dokununca kapanır.
- Mesajın kendi alanı dışında dokunmayı engellemez. Klavye, alt menü ve güvenli alanın üstünde durur; `Modal` açıkken de görünür olmalı ya da pencere kapanınca çıkmalı (hangisi sağlamsa).
- Zemin `primary-dark`, yazı beyaz, onay simgesi. Ekran okuyucuya duyurulur (`accessibilityLiveRegion="polite"`). Sistemde animasyon kapalıysa animasyonsuz.
- Mesaj yerel kayıt başarılı olunca çıkar; sunucuya gitmesi beklenmez. Reddedilen ya da hiçbir şey değiştirmeyen işlemde ÇIKMAZ.

## 2. Hangi işlemler
Sözler panelin `tr.json` → `feedback` bölümüyle harfi harfine aynı:
- Müşteri: eklendi, bilgileri kaydedildi, arşivlendi, arşivden çıkarıldı, silindi.
- İş: arşivlendi, arşivden çıkarıldı, silindi, onaylandı, düzenlemeye açıldı, iptal edildi, iptali geri alındı, beklemeye alındı, bekletme kaldırıldı/not kaydedildi.
- Montaj: tarihi kaydedildi/kaldırıldı, iş tamamlandı, montajsız teslim edildi, geri alındı.
- Para: iskonto, kapora, ödeme (eklendi/kaydedildi/silindi). Aksesuar: eklendi/kaydedildi/silindi.
- Toplu ürün işaretleme ("Hepsini sipariş verildi yap").
- Katalog, marka, tedarikçi, pile, tür, sözleşme maddesi: ekleme, kaydetme, silme/kaldırma. Ayarlar: firma bilgileri.
- Takvim kaydı: panelde karşılığı varsa aynı söz.

## 3. Çıkmayan yerler
Ölçü, ürün, kumaş, fiyat yazma ve tuvaldeki her işlem; tek ürünün durum çipi; yeni iş açılınca (ekran zaten değişir); senkron; giriş/çıkış.

## 4. Bitti sayılması
Mesaj deposu ve bileşen testli (süre, yerine geçme, reddedilen işlemde çıkmama). mobile tsc + jest 3 parça (en çok 2 işçi). Emülatör denemesi PM'de. Push yok, Android derleme dosyalarına ve sürüm numarasına dokunulmaz.
