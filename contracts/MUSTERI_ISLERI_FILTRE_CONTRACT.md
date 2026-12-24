# Müşteri detayında iş arama ve durum filtresi (tablet + panel)

**Durum:** DEVREDİLDİ 2026-12-24 (sahibi onayı).
**Amaç:** çok işi olan müşteride eski işi hızlı bulmak. Migration, senkron, yeni bağımlılık yok.

- **Ne zaman:** müşterinin listelenen iş sayısı **5'ten fazlaysa** (6+). Eşik tek ortak sabit. Sayı süzmeden önceki sayıdır: arama sonucu azalınca çubuk kaybolmaz. İş silinip/arşivlenip 5'e inerse çubuk kalkar ve süzme sıfırlanır (gizli süzme kalmaz).
- **Çubuk:** arama kutusu ("İş no, oda veya kumaş ara") + durum çipleri Tümü / Açık / Tamamlandı / İptal. Tarih filtresi yok.
- **Eşleşme:** Müşteriler aramasının iş eşleştirmesi (`searchArchive` altındaki ortak kod: Türkçe katlama, iş no, oda, kumaş) ve `CUSTOMER_STATUS_FILTERS`ın durum kuralı. İkinci bir kural yazma; gerekiyorsa mevcut koddan saf fonksiyon ayır (Müşteriler araması davranışı değişmez). Müşteri adı/telefonu eşleşme sayılmaz (hepsi aynı müşteri).
- **Sıra** değişmez. "İşler · N" süzülünce "İşler · 2 / 8" olur; "Son iş" süzmeden etkilenmez. Sonuç yoksa: "Bu aramayla eşleşen iş yok." (Yeni İş düğmeli boş durum yalnız hiç iş yokken.)
- **Tablet:** `CustomerOrdersSection`; çip ve kutu görünümü `CustomerSearchBar` ile aynı (ortak parça çıkar gerekiyorsa). `useDeferredValue`. Klavye açıkken liste erişilir. Salt okunur hesapta da çalışır.
- **Panel:** `CustomerDetailView.vue`; Müşteriler sayfasındaki arama/çip bileşenleri kullanılır. Bellekte süzer.
- Başka müşteriye geçince süzme sıfırlanır.
- **PM aynı anda** `CustomerSearchBar.tsx`, `AppRail.tsx`, `NotificationBell.tsx`, `CustomersTopBar.tsx` üzerinde çalışıyor: bu dört dosyaya dokunma; ortak parça gerekiyorsa yeni dosya aç ve raporla, birleştirmeyi PM yapar.
- **Denetim:** saf fonksiyon testleri (eşik 5/6, durum, no, oda, kumaş, Türkçe harf, sıfırlama), tsc, jest tam, vue-tsc, lint, panel mock tarayıcıda 360/1280 açık + koyu. Emülatör PM'de. Tablet ve panel **ayrı commit**, yalnız kendi dosyaların `git commit -- <dosyalar>` ile; push yok.
