# Tablet Canlı B2 + N3: tablet kendiliğinden yenilenir, tablette bildirim listesi

**Durum:** BİTTİ 2026-12-23 (emülatör + canlı panel §5 kabulü geçti; B2-5 cihaz bulgusu düzeltmesi dahil). Ölçü ekranı hızı eski sürümle yan yana ölçülmedi, çizim kodu bu turda değişmedi. Uzaktan gelen ödeme şartı yalnız testle doğrulandı (panelde o alan yok).
**Karar kaynağı:** vault `perde-app-faz2-tasarim.md` §9.10 "Canlı izleme yöntemi", "Tablet canlı B2 + N3" (2026-12-23). Panel karşılığı: `archive/WEB_CANLI_B1_CONTRACT.md`, `WEB_BILDIRIM_N1_CONTRACT.md`.
**Yayın:** push edilir, ayrı AAB çıkmaz (sonraki perdeci revizesiyle).

## 1. Kapsam
- **B2:** panelde ya da başka tablette değişen veri, uygulama öndeyken tablete kendiliğinden gelir.
- **N3:** tablette zil ve bildirim listesi.

**Kapsam dışı:** varlık ("kim, hangi odada"), yazım beklemesini kısaltma, telefon/web push, sunucu ve panel değişikliği, yerel 09:00 hatırlatmasında değişiklik, yeni paket, SQLite migration, sürüm artırma. Sunucuda ihtiyaç doğarsa dur, PM'e yaz.

## 2. B2: canlı yenileme (B2-1)

### 2.1 Bağlantı `mobile/src/remote/live.ts`
Panelin `realLive.subscribe`'ı ile aynı davranış: `company:{companyId}` özel kanalı, `changed` olayı, `parseLiveSignal`, token yenilenince `realtime.setAuth`. `@supabase/*` yalnız `src/remote/` içinde. Ortak mantık `shared/sync/liveSignal.ts`'ten (batcher, resubscribe kapısı) kullanılır, kopyalanmaz.

### 2.2 Tetikleyici `mobile/src/store/liveTriggers.ts`
`startSyncTriggers` deseninde, aynı yerde (`AuthGate`) başlar ve durur.
- Bağlantı yalnız: anahtar açık, `isSyncEligible()`, firma kimliği var, `initialSyncDone`, uygulama **önde**. Arka plana geçince kapanır, öne gelince yeniden kurulur (öne geliş eşitlemesi zaten var, çift tur doğmasın). Çıkışta ve firma değişince kapanır.
- `data` sinyali → `syncNow()` (sürüyorsa mevcut katlama). `notice` → yalnız bildirim listesi. Kendi `client_id`'mizin sinyali yok sayılır.
- Kopup geri gelince bir kez tam yenileme (panel kuralı).
- Kanal hatası kullanıcıya gösterilmez, senkron durumunu değiştirmez; bugünkü tetikleyiciler yedek kalır. Periyodik sorgu eklenmez.
- **Döngü yok:** çekilen veri yazım sayılıp yeni push/sinyal doğurmamalı. Testle kanıtla.

### 2.3 Düzenleme tutuşu
Yabancı `hold` sinyali **açık (seçili)** sipariş içinse: önce `syncNow()` biter, sonra `claim(orderId)`. Sıra önemli: panel işi bıraktığında tablet eski veriyle düzenlemeye başlamamalı. Eşitleme başarısızsa claim yine bugünkü kurala göre denenir. Başka siparişlerin tutuş sinyali bir şey yapmaz. Tablet tutuşu kendisindeyken yabancı sinyal gelirse (panel devraldı) ekran bugünkü gibi salt okunura geçer.

**Değişti (2026-12-23, PM cihaz bulgusu):** kendiliğinden tazeleme (yabancı `hold` sinyali, kopma sonrası, tutuş başkasındayken öne geliş ve öyle bırakılmış iş) tutuşu **asla almaz**, yalnız eşitler ve durumu okur. Boştaysa sipariş düzenlenebilir görünür ama tutuş ancak kullanıcı o siparişe yazınca ya da siparişi yeniden açınca alınır. Neden: panel iş sayfasından ölçü ekranına geçerken tutuşu bir an bırakıp geri alıyor; boşta duran tablet o aralıkta kaptı ve panelin yazımı `edit_held` ile reddedildi.

### 2.4 Ekran oynamaz
- Tutuş tablette iken açık ölçü ekranı: seçim, geri-al yığını, tuş takımı ve yarım değer korunur (`keepOpenOrder`, K5-4). Arkada gelen başka siparişler bunu bozmaz.
- **Açık sipariş uzaktan değişirse** (panel düzenliyor, tablet salt okunur izliyor): bugünkü `reloadFromDb` seçimi sıfırlıyor olabilir. Kural: seçili sipariş ve oda hâlâ varsa seçim ve tuval görünümü korunur, geri-al yığını temizlenir; oda silindiyse siparişin ilk odası; sipariş silindi/arşivlendiyse bugünkü davranış. Yedekten geri yükleme yolu değişmez.
- Açık formlar (Yeni Müşteri, fiyat, katalog, ayar) ve arama kutusu yenilemede kapanmaz, yazılan kaybolmaz. Liste kaydırma yeri korunur. Korunmayan bir yer bulursan raporla; küçükse düzelt.

## 3. N3: bildirim listesi (B2-2)
- `mobile/src/remote/notifications.ts`: `notifications_list`, `notifications_mark_read` (`editHold.ts` deseni, zaman aşımı, `RemoteFailure`). Panelin ayrıştırıcısı `shared/`a taşınıp iki tarafta kullanılabilir.
- Store: yalnız bellekte. Çekme: oturum hazır olunca, öne gelişte, `notice` sinyalinde, liste açılınca. Çıkışta temizlenir; başka hesabın listesi görünmez.
- **Yalnız sipariş bildirimleri** (`order_id` dolu). Abonelik bildirimi tablette gösterilmez: şeridi zaten var, uygulamada ödeme yönlendirmesi yok (kural 6). Sayı gösterilen satırlardan hesaplanır; "Tümünü okundu yap" yalnız onların kimliklerini yollar.
- **Yer:** Müşteriler ekranının üst şeridinde, "Yeni Müşteri"nin solunda zil (en az 44 px dokunma alanı), okunmamış sayısı (`9+`), erişilebilirlik etiketi sayıyı söyler. `ScreenTopBar`a genel bir yan öğe yeri eklenebilir; diğer ekranların görünümü değişmez. Salt okunur hesapta da görünür. Anahtar kapalıyken görünmez.
- **Liste:** mevcut açılır/panel desenlerinden biri. Başlık "Bildirimler", "Tümünü okundu yap"; satır: başlık, gövde, zaman, okunmamış noktası (yalnız renk değil). İçeride kayar. Metinler paneldekiyle aynı: "Henüz bildirim yok.", hata "Bildirimler alınamadı." + "Tekrar dene", internet yoksa "İnternet bağlantısı yok." Eldeki liste varken hata listeyi gizlemez.
- Dokununca okundu olur ve `reminderTapRoute` ile `/orders/{id}/summary` açılır. İş bu tablette yoksa: "Bu iş bu tablette bulunamadı." İyimser okundu; sunucu reddederse yeniden çekilir.
- Sistem bildirimi, ses, rozet **yok**: 09:00'da çalan yerel hatırlatma aynen kalır.

## 4. Kurallar
- Uzak veritabanına yazma yok, push yok, emülatör ve APK derlemesi PM'de. Alt ajan yok, yeni paket yok.
- `panel/src/auto-imports.d.ts` ve `.impeccable/` commit'lenmez, geri alınmaz. Dosyalar adıyla eklenir. `Co-Authored-By` yok.
- Önce test. Kapsanacaklar: önde/arkada bağlan/kopar, kendi sinyali, `data`/`notice`/`hold` ayrımı, eşitle→claim sırası, döngü yok, kopma sonrası tek yenileme, çıkışta temizlik, uzaktan değişen açık siparişte seçim, bildirim store'u ve sipariş süzgeci.
- Doğrulama: mobile `npx tsc --noEmit`, `npx jest --maxWorkers=50%`; `shared/` ya da panel değişirse panel `npx vue-tsc -b`, `npm run lint`, `npx vite build`.
- İki commit: B2-1, B2-2. TASK.md kutuları işaretlenir, madde eklenmez. Çelişkide dur, PM'e yaz.

## 5. PM kabul (emülatör + canlı panel, Arslan Perde)
1. Tablet Müşteriler ekranında dururken panelden eklenen/düzeltilen müşteri dokunmadan gelir.
2. Tablette ölçü girerken panelden başka iş değişir: seçim, tuş takımı, geri al bozulmaz.
3. Panel açık işi düzenlerken tablet izler: ölçü gelir, oda ve görünüm sabit. Panel bırakınca tablet güncel veriyle düzenler.
4. Arka plan → ön, uçak modu aç/kapa: bağlantı toparlar, hata görünmez.
5. Döngü yok (sunucu günlüğünde boşta çağrı yok).
6. Zil: bildirim gelir, işi açar, okundu panelle ortak, yeniden açılışta doğru.
7. Kapat-aç sonrası veri yerinde; ölçü ekranı hızı değişmemiş.
