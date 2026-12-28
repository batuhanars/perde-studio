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

## Doğrulama (2026-12-28, canlı, test firması İş #10, emülatör 1.0.30)
- [x] pgTAP 1280/1280, jest 3430/3430, tsc ve panel lint temiz. Yedek alındı, `db push`, push `3e8a2e4`.
- [x] Tutuş tabletteyken panel istemcisi (SQL'den aynı üye adına): `held_by_me: true`, yazım kabul.
- [x] Tutuş paneldeyken eski tablet işi açar: şerit yok, düzenleme açık, tutuş tablete geçer.
- [x] İnternetsiz: tablet sol yükseklik 251, panel sol 240 + sağ 260 + duvar 45. Bağlanınca: sol 251, **sağ 250**, duvar 45. Tablet satırı **bütün** gönderir; aynı pencerenin iki yüksekliği (ve notu) tek satırdır, birlikte ezilir. Parçalar ve ürünler ayrı satır, korunur.
- [ ] Panel arayüzünde elle bakış (tarayıcı eklentisi bağlı değildi).

Daraltma istenirse: tablet de panel gibi yalnız değişen sütunları gönderir (sunucu kısmi satırı kabul ediyor); yeni tablet sürümü ister, ayrı iş.
