# Duyuru: alıcı seçimi, okundu bilgisi (sahibi onayı, 2026-12-29)

`WEB_DESTEK_CONTRACT.md`nin duyuru kısmını genişletir ("firmaya özel duyuru" kapsam dışı maddesi kalktı). Yalnız `supabase/` ve `panel/`; `mobile/` değişmez, yeni AAB gerekmez.

**Kapsam dışı:** ileri tarihli gönderim, resim, kayıtlı firma grupları, e-posta. Duyuru Android uygulamasında da göründüğü için formdaki "ödeme ve paket bilgisi yazmayın" notu her alıcı seçiminde durur.

## DS1 — Sunucu (tek migration, yalnız ekleme)
- `announcements.audience`: `all | only | except | test`, varsayılan `all`.
- `announcement_recipients (announcement_id, company_id, member_id, read_at)`; duyuru, firma ya da üye silinince satır da silinir. RLS açık, politika yok. Bildirimler 30 günde silindiği için okunma burada saklanır: `notifications.read_at` dolunca (her okuma yolundan) bu satıra yazılır. Eldeki duyurular için mevcut bildirimlerden doldurulur; bildirimi silinmiş eski duyurunun okunması bilinmez, 0 yazılmaz.
- `admin_announce(p_id, p_title, p_body, p_audience, p_company_ids)`:
  - `all`: bugünkü alıcılar (silinmemiş firmaların aktif sahipleri). `only`/`except`: liste boş olamaz. `test`: yalnız `companies.is_test`.
  - Bilinmeyen ya da silinmiş firma kimliği hata verir, sessizce atlanmaz. Alıcı 0 ise hiçbir şey yazılmaz, hata döner.
  - `p_id` panelde üretilir: aynı kimlikle ikinci çağrı yeni bildirim göndermez, ilk sonucu döner (telefon bildirimi geri alınamaz).
  - Eski iki parametreli sürüm bu migration'da kalır (yayın sırasında eski panel açık olabilir) ve alıcı satırı yazar.
- `admin_announcements()`: `audience`, alıcı firma sayısı, okuyan firma sayısı (bilinmiyorsa `null`) ve `only`/`except` için firma adları. `admin_announcement_recipients(p_id)`: firma, okudu mu, ne zaman; okumayan üstte.
- Yetki `app.require_system_admin()`; anon ve düz üye her fonksiyonda reddedilir. Testler yerelde: dört alıcı türü, boş/yanlış liste, aynı kimlikle tekrar, okuma yolları (tek, tümü), 30 gün temizliğinden sonra okunma, geri alma, firma silinmesi, yetkiler.

## DS2 — Panel
- **Alıcılar** (form içinde): Bütün Firmalar / Seçtiklerim / Şunlar Hariç Hepsi. Son ikisinde arama, durum süzgeci (`admin_companies.status`), kutucuklu liste, "Listelenenleri Seç" / "Seçimi Temizle", üstte seçilenler (kaldırılabilir). Süzgeç değişince seçim durur. Seçim türü değişince seçilen firmalar korunur ama ekranda hangi anlamda kullanıldığı açık yazar. Alıcı seçici ayrı bileşendir; dialog 800 satıra yaklaşmaz.
- **Onay adımı:** "3 firmaya gider" + adlar; hariçte "Diamond Perde hariç 12 firmaya gider". Uzun listede ilk adlar ve "ve N firma daha", açılınca hepsi. Metin değişmeden geri dönülebilir.
- **Deneme gönderimi:** onay adımında "Deneme Firmama Gönder" (`test`). Test firması yoksa düğme pasif, nedeni yazar. Gönderince pencere açık, metin yerinde kalır. Geçmişte "Deneme" etiketiyle durur.
- **Geçmiş:** alıcı özeti ("Bütün firmalar", "Yalnız: …", "… hariç"), "12 firmadan 7'si okudu"; tıklayınca okuyan/okumayan listesi, firma adı firma sayfasına gider. "Geri Al" onayında: "Telefona düşen bildirim silinmez, duyuru listeden kalkar."
- **Tekrar Kullan:** başlık ve metni yeni duyuruya kopyalar; alıcı seçimi kopyalanmaz (yanlış firmaya gitmesin), Bütün Firmalar da kendiliğinden seçilmez: alıcı seçilmeden ilerlenmez.
- **Firma sayfası:** "Duyuru Gönder"; aynı pencere, Seçtiklerim ve o firma seçili açılır. Silinmiş firmada yok.
- Firma listesi okunamazsa seçili firmalarla gönderilemez, hata ve Tekrar Dene görünür.

## Kabul
- [ ] Yerel veritabanı testlerinin tamamı; `npm run build`, `npm run lint`
- [ ] Mock: 1440 ve 390 px, açık/koyu; 1, 3 ve 150 firma; uzun firma adı; klavyeyle seçim; konsol hatası yok
- [ ] PM: migration canlıya (`db push --remote`), sonra panel yayını; sahibi deneme firmasına bir duyuru gönderir

## Çalışma kuralı
Dev push ETMEZ, canlı buluta bağlanmaz, `.env*` ve `mobile/` dosyalarına dokunmaz, yeni paket eklemez. Contract dışı ihtiyaçta dur, yaz.
