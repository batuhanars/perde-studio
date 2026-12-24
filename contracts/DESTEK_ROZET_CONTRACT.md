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

## 5. Açık yazışma ve liste anlık (DR3) — 2026-12-24, sahibi onayı
WEB_DESTEK "Anlık yenileme yok" kararının ve §2/§3'teki "açık talep yenilenmez" sınırının yerine geçer. **Mail görünümü değişmez:** baloncuk, "yazıyor", "görüldü", ses yok. Yalnız panel; migration yok (`20261231000000` canlıda).
- **Açık talep (iki taraf):** firma `notice`, yönetici `admin` sinyalinde talep yeniden çekilir. Gelen mesaj en alta yumuşak geçişle eklenir (~250 ms, opaklık + kısa kayma; `prefers-reduced-motion`'da geçiş yok), arka planı ~3 sn hafif renkli kalıp söner. İlk açılışta ve kendi gönderdiğin mesajda vurgu yok. Yeni mesaj kimliğe göre bulunur; yeniden çekme var olanları titretmez. Durum rozeti (Cevaplandı/Kapandı) da güncellenir.
- **Yazarken rahatsız etmez:** taslak, odak ve imleç korunur. Kullanıcı en alttaysa mesaj görünür kalır; değilse ya da cevap yazıyorsa kaydırma yapılmaz, "Yeni mesaj" düğmesi çıkar, basınca mesaja iner ve kaybolur.
- **Okundu:** talep açık VE sekme görünürse gelen cevap okundu olur (rozet + zil düşer, bir an yanıp sönmesi kabul); sekme arka plandaysa rozet durur, dönünce düşer.
- **Liste (iki taraf):** yeni ya da yeni mesajlı satır üste yumuşak kayar ve ~3 sn vurgulanır. İlk yüklemede, süzgeç ve sayfa değişiminde vurgu yok.
- **Erişilebilirlik:** yeni mesaj `aria-live="polite"` ile duyurulur; renk tek işaret değildir. Vurgu açık ve koyu temada okunur.
- Sinyal gelmezse bugünkü yenilemeler (açılış, pencereye dönüş) sürer; saniyelik yoklama eklenmez.
- **Denetim:** vue-tsc, lint, build; mock'ta iki tarafta gelen mesaj, yazarken gelen mesaj (taslak + odak + kaydırma ölçülerek), arka plan sekmesi, liste vurgusu, reduced-motion; 360/1280 açık + koyu. Görüntüler `rapor/destek-anlik/`.
