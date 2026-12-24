# Web Takvim: randevu, ürün gelişi ve teslimler (TK)

**Karar:** 2026-12-24, sahibi onayladı. Takvim yalnız panelde; tablette ekran yok. Gecikme bildirimi 1.0.29'un zilinde de görünür (işe bağlı); `agenda_today` ve `appointment_soon` tablette `notificationView` eklemesiyle, sonraki AAB'de görünür.

## 1. Takvimde ne var
| Tür | Kaynak |
|---|---|
| Teslim | `orders.delivery_date`, kendiliğinden; takvimden değişmez |
| Ürün siparişi | `supply_ordered_at` (Ürün Takibi), kendiliğinden, gün + marka başına tek satır; **başta kapalı** |
| Ölçü, Montaj | Elle: müşteri zorunlu, saat ve not isteğe bağlı |
| Ürün gelecek | Elle: marka ya da başlık zorunlu, saat ve not isteğe bağlı |
| Diğer | Elle: başlık zorunlu, saat ve not isteğe bağlı |

Aynı tarih iki yerde tutulmaz: teslim ve sipariş tarihi elle girilmez. Sürükleme yok. Yalnız ay görünümü.

## 2. Sunucu (`20270101000000_calendar.sql`, yalnız ekleme)
- `public.calendar_entries`; erişim yalnız RPC (`calendar_list/save/set_done/delete`). Okuma aktif üye; yazma yönetici ve yazılabilir abonelik.
- Hesap silmede satırlar `company_settings` cascade'i ile gider; silme fonksiyonu değişmez. Silinen müşterinin kayıtları listelenmez.
- Senkron, sürüm kapısı ve mevcut bildirim üreticisi değişmez.

## 3. Bildirimler (ayrı üretici, 5 dakikada bir)
- `agenda_today`: 09.00, o günün yapılmamış kayıtları tek bildirimde. 10.00'dan sonra eklenen için üretilmez.
- `appointment_soon`: saatli kayda en çok 1 saat kala. Tarih ya da saat değişirse eskisi silinir, yenisi üretilir.
- `delivery_overdue`: teslim günü geçmiş, tamamlanmamış iş; 09.00'dan sonra, iş ve tarih başına bir kez, en çok 3 gün geriye. İş tamamlanınca bildirim kalkar.

## 4. Test ve kabul
- pgTAP: yetki, firma ayrımı, doğrulama, üç bildirim, hesap silme. Jest: takvim birleştirme. Panel: örnek veriyle ekle, düzenle, yapıldı, sil, dar ekran, iki tema.
- Canlı kurulum sahibinin ayrı onayıyla; önce migration, sonra panel push.
