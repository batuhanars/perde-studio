# Destek rozetleri anlık (DR) — 2026-12-24, sahibi isteği

**Amaç:** Yeni destek talebi/cevabı sayfa yenilemeden rozetten anlaşılsın. **Açık talebin yazışması anlık yenilenmez** (WEB_DESTEK §3 kararı aynen; bu tur onu değiştirmez).

## 1. Sunucu (yalnız ekleme, yeni migration `20261231000000_support_admin_signal.sql`)
- `app.signal_admin_change(p_kind text)`: `realtime.send({kind}, 'changed', 'admin', true)`; `signal_company_change` gibi hatayı yutar, API'ye kapalı. Yükte firma, konu, kimlik YOK.
- `public.support_requests` satır tetiği (after insert or update): `status` ya da `last_message_at` değiştiyse `signal_admin_change('support')`. Var olan destek RPC'lerinin gövdesi değişmez. Hesap silmedeki `delete` için de sinyal (rozet düşsün).
- `realtime.messages` yeni select politikası: `extension = 'broadcast' and realtime.topic() = 'admin' and app.is_system_admin()`. `company_signal_select` değişmez; insert politikası yok.
- pgTAP: yönetici `admin` konusunu okur; firma üyesi, pasif üye ve anon okuyamaz; yönetici olmak başka firmanın konusunu açmaz; talep açma/yanıt/kapatma sinyal yazar; `realtime.send` hatası talep açmayı bozmaz; mevcut destek ve canlı sinyal testleri aynen geçer.

## 2. Panel — yönetici
- Sistem yöneticisi oturumunda (yerleşimde bir kez) `admin` kanalına abone olunur. Sinyalde 1 sn toplama, sonra yalnız **bekleyen sayısı** ve **talep listesi** yenilenir; açık talep sayfası yenilenmez. Kopup geri gelince bir kez yenilenir. Mevcut 60 sn / 30 sn yoklama yedek kalır.
- Abonelik kodu `realLive.subscribe` ile ortak olsun (konu parametresi); kopya yazma. Firması olan yönetici iki kanala da abone olabilir. Çıkışta ve rol değişince bırakılır. Migration yokken kanal reddi sessiz, yoklama çalışır.

## 3. Panel — firma
- Sol menüde **Destek** satırında sayaçlı rozet: okunmamış `support_reply` bildirimi sayısı (aynı bildirim sorgusu; yeni sorgu yok). Yönetici rozetiyle aynı görünüm, dar menüde nokta, erişilebilir ad "N yeni cevap".
- `notice` sinyaliyle anlık artar (zil ile birlikte). Talep açılınca `support_mark_seen` ile ikisi de düşer.
- Zil: cevap gelince rozet anlık çıkar (bugün böyle olmalı; mock'ta ve kodda doğrula, bozuksa düzelt). Zilden, zaten açık olan talebin bildirimi seçilirse talep yeniden çekilir ve okundu olur.
- Destek listesinde okunmamış cevabı olan satır ayırt edilir ("Yeni cevap" işareti); aynı veriden.

## 4. Denetim
vue-tsc, lint, build; mock'ta: yeni talep → yönetici rozeti, cevap → firma rozeti + zil, talebi açınca düşme; 360/1280 açık + koyu, dar menü. Görüntüler `rapor/rozet/`. `mobile/` ve `shared/` değişmez (yönetici kanalı ayrı tür; `LiveSignalKind`'a dokunma, tablet bilmediği türü zaten yok sayıyor). Dev push etmez, canlıya bağlanmaz.
