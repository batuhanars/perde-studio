# Düzenleme tutuşu: cihaz değil kişi

**Durum:** 2026-12-28 sahibi onayladı. PM yazdı ve uyguladı (küçük iş).
**Neden:** tek hesaplı dükkânda panel, tablet ve telefon aynı kişinin; tutuş istemciye baktığı için kişiyi kendisine karşı kilitliyordu.

## Kural
- Aynı üyenin istemcileri birbirini engellemez, uyarı çıkmaz. Başka üye için D1 kuralı aynen geçerli.
- `order_edit_claim`: tutuş aynı üyedeyse `held_by_me: true`. Tutan web ise satır yeni istemciye geçer; tutan tablet ise satır tablette kalır (süresiz; web'in 30 dakikası onu kısaltmaz), cevapta çağıranın kimliği döner.
- `order_edit_status(p_order, p_client_id default null)`: kendi istemcisinin tutuşu ve başka üyenin tutuşu döner; aynı üyenin başka istemcisi `null`. Eski tablet `p_client_id` göndermez, kendi üyesinin tutuşunu `null` görür ve düzenlenebilir kalır.
- `sync_push` (`app.edit_hold_conflict`): yalnız başka üyenin tutuşu `edit_held` verir.
- **Kabul edilen bedel (sahibi):** aynı ölçü iki cihazda değişirse sunucuya son ulaşan kalır.
- Tablo, sürüm kapısı ve tablet şeması değişmez; yeni AAB gerekmez.
