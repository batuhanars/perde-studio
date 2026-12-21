# Web Canlı İzleme B1: "değişti" sinyali + panelde kendiliğinden yenileme

**Durum:** BİTTİ (2026-12-21). B1-1 `1507519` + B1-2 `7eb5d2e` + test düzeltmesi `008fb6d`. Migration canlıda (`db push`, sahibi onayı). pgTAP: önce geri alınan provada (ilk koşu 22/24: `realtime.send` payload'a kendi `id`'sini ekliyor, test düzeltildi), sonra kurulu hâliyle 24/24, iz yok. PM canlı (Arslan Perde, panel + emülatör 1.0.21): tablet ölçü ekranını açınca "Sahada" satırı panelde ≈2 sn (eskiden 60 sn); tablet ölçü girişi panele yenilemesiz geldi (Tamam → çekme 6 sn = tablet 5 sn + panel 1 sn), "son değişiklik" saati göründü; geri alma da yansıdı; tablette Düzenlemeye Aç → panelde satır yenilemesiz kalktı. Sunucu yazım başına tek sinyal attı. Görülen çift çekme panel kodundan değil: PM'in ekran görüntüsü sekmeyi odaklayınca `refetchOnWindowFocus` tetikleniyordu; tarayıcıya dokunmadan ölçüldüğünde tek çekme. Bulgu: `realtime.messages` günlük bölümleri yalnız Realtime'a istemci bağlıyken açılıyor (canlıda 12-21'e kadar yoktu). Denenmedi: kopma sonrası geri gelme canlıda (birim testle kapsandı). Tablet tarafı (A + B2) revize AAB'siyle.
**Karar kaynağı:** vault `perde-app-faz2-tasarim.md` §9.10 "Canlı izleme — KARAR" ve "Canlı izleme yöntemi + bildirim alıcısı — KARAR" (2026-12-21, sahibi onayı).

## 1. Amaç ve kapsam

Patron panelde bir siparişi açık tutarken, tabletin yaptığı değişiklikler **sayfa yenilemeden** birkaç saniye içinde panelde görünsün. Telefondan ya da TV tarayıcısından izleme de bununla gelir.

Yöntem: **veri kanaldan akmaz.** Sunucu, başarılı bir yazımdan sonra firmanın özel Realtime kanalına kısa bir "değişti" sinyali atar. Panel sinyali alınca veriyi bugünkü yoldan (`sync_pull` → `COMPANY_DATA_KEY`) yeniden çeker. Yetki tek yerde, bugünkü RLS ve RPC'lerde kalır.

**Kapsam:**
- Sunucu: sinyal yardımcısı, `sync_push` ve tutuş RPC'lerinden sinyal, `realtime.messages` okuma politikası.
- Panel: kanala abone olma, sinyalde yeniden çekme, sipariş ekranındaki tutuş satırına "son değişiklik" saati.

**Kapsam dışı (bu turda yazılmaz):**
- Tablet kodu. B1 mevcut 1.0.21 tabletle çalışmalı; tablet hiçbir şey bilmez.
- Varlık bilgisi (Presence: kim, hangi oda), tablette sinyalle yeniden çekme, tablette yazım beklemesini kısaltma. Bunlar A + B2'de, perdeci revizeleri AAB'siyle gelir.
- Bildirim merkezi, web push.
- Supabase proje ayarı değişikliği (Realtime "yalnız özel kanallar" gibi). Gerekirse PM'e dön.

## 2. Sunucu (B1-1)

Yeni migration: `supabase/migrations/20261222000000_web_live_signal.sql`. Bulut şeması kuralı geçerli: yalnız ekleme, mevcut sütun ve fonksiyon imzası değişmez.

### 2.1 Sinyal yardımcısı

`app.signal_company_change(p_company uuid, p_kind text, p_order_ids uuid[], p_client_id uuid)`, `security definer`, `search_path` sabit.

- Çağrı: `realtime.send(payload, 'changed', 'company:' || p_company::text, true)`. Canlı projede imza doğrulandı: `realtime.send(payload jsonb, event text, topic text, private boolean)`.
- Payload: `{ "kind": "data" | "hold", "order_ids": [...], "client_id": "<uuid|null>" }`. **Kişisel veri yok:** müşteri adı, tutar, ölçü konmaz.
- `order_ids` en çok 50 kimlik taşır. Daha fazlaysa boş liste ve `"all": true` gönderilir.
- **Sinyal hatası yazımı asla geri almaz.** Gövde `begin … exception when others then raise warning …; end` içinde olur. Realtime arızası `sync_push`'u düşürmez.
- `public`'e ve `authenticated`'a `execute` verilmez. Yalnız sunucu fonksiyonları çağırır.

### 2.2 `sync_push`

- Son tanım `20261221000000_web_d10a_settings_gate.sql`'dan **birebir** kopyalanır. D10a muafiyet kapısı ve diğer davranışlar aynen korunur.
- Yazım başarıyla bittikten sonra, fonksiyon dönmeden önce **tek bir** sinyal atılır.
- `order_ids` payload'dan toplanır:
  - `tables.orders` satırlarının `id`'si;
  - `order_id` taşıyan bütün tabloların `order_id`'si (`rooms`, `windows`, `width_segments`, `product_layers`, `layer_addons`, `rustik_attachments`, `order_items`, `order_payments`, `order_contracts`, `layer_prices`, `addon_prices`, `order_item_prices`, `order_prices`);
  - tekrarlar ayıklanır.
- Sipariş dışı değişiklikte de (müşteri, katalog, ayar, `company_settings`) sinyal atılır: `kind: data` ve uygun düştüğü kadar boş `order_ids`.
- Hiçbir şey uygulanmadıysa (boş push) sinyal atılmaz.
- `client_id`: payload'daki `client_id`.

### 2.3 Tutuş RPC'leri

- `order_edit_holds` tablosuna yazan **bütün** fonksiyonlar bulunur: `order_edit_claim` (devralma dahil), `order_edit_release` ve varsa başkaları. Her biri başarılı değişiklikten sonra `kind: hold`, `order_ids: [p_order]` sinyali atar.
- Fonksiyonların son tanımları kopyalanır, imzalar değişmez.
- Listeyi rapora yaz.

### 2.4 Kanal okuma politikası

- `realtime.messages` üzerinde `authenticated` için **yalnız select** politikası:
  - `extension = 'broadcast'`;
  - `realtime.topic() = 'company:' || <üyenin firması>::text`.
- Üyenin firması bugünkü RLS'in kullandığı yoldan alınır (`app.current_company_id()`). Pasif üye kuralı bugünkü RLS ile aynı olmalı. Farklıysa dur, PM'e sor.
- **Insert politikası yazılmaz.** İstemci bu kanala mesaj gönderemez.
- Canlı projede `realtime.messages` üzerinde RLS açık ve politika sayısı 0 (PM ölçtü, 2026-12-21).

**Not (PM provası):** `realtime.messages` bölümlü bir tablodur. Günlük bölümleri Realtime servisi, bir istemci bağlıyken kendisi açar. Canlıda 12-21'e kadar hiç bölüm yoktu; panel bağlanınca 20–24 Aralık bölümleri oluştu. Hiç istemci bağlı değilken `send` yalnız uyarı verir ve yazım geri alınmaz. Dinleyen olmadığı için kayıp yok. Ayrıca `realtime.send` payload'a kendi `id` alanını (mesaj uuid'i) ekler; pgTAP 19 ve 20 bu anahtarı karşılaştırmadan önce `payload - 'id'` ile ayıklar.

### 2.5 Testler (pgTAP)

Yeni dosya: `supabase/tests/web_live_signal.test.sql`. Kanıtlanacaklar:

1. `sync_push`, `company:<firma>` konusuyla `realtime.messages`'a bir satır yazar. `order_ids` beklenen kimlikleri içerir: bir `orders` satırı ve bir `windows` satırı içeren push ile. `client_id` doğru gelir.
2. Boş push satır yazmaz.
3. `company_settings` push'u `kind: data` sinyali yazar.
4. Claim ve release `kind: hold` sinyali yazar.
5. Politika:
   - A firmasının üyesi `company:A` mesajını görür;
   - `company:B` mesajını görmez;
   - `authenticated` rolü `realtime.messages`'a insert yapamaz.
6. 51 sipariş kimliğinde `all: true` gelir ve liste boştur.
7. Payload'da yalnız `kind`, `order_ids`, `client_id` ve gerekirse `all` anahtarları bulunur.

Dev uzak veritabanında **koşmaz**. Testi yazar, söz dizimini olabildiğince yerelde kontrol eder. Uzakta koşmak PM'in işi.

## 3. Panel (B1-2)

### 3.1 Abonelik

- Yeni composable: `useLiveSignals`. Oturum açık yerleşimde **bir kez** kurulur. Sayfa başına kurulmaz.
- Özel kanal: `company:<firma kimliği>`, `config: { private: true }`.
- Oturum belirteci kanala verilir (`realtime.setAuth`). Belirteç yenilenince tekrar verilir.
- Çıkışta kanal kaldırılır.
- `VITE_USE_MOCKS=true` modunda hiçbir şey kurulmaz (no-op).
- `supabase-js` doğrudan bileşenden çağrılmaz. Kanal kurulumu `lib/` içindeki mevcut istemci üzerinden yapılır; bugünkü katman düzenine uy.

### 3.2 Sinyal alınınca

- `client_id === getPanelClientId()` ise yok sayılır. Kendi yazımımız zaten invalidate ediyor.
- Diğer sinyaller **1 sn** toplanır (debounce). Sonra:
  - `kind: data` (ya da `all`) → `COMPANY_DATA_KEY` invalidate;
  - her `order_id` için `['order-edit-hold', id]` invalidate. `kind: hold` için yalnız bu yapılır, gerekirse `COMPANY_DATA_KEY` de.
- Her sipariş için "son sinyal saati" tutulur: oturum boyunca bellekte, küçük bir reaktif harita.

### 3.3 Kopma ve geri gelme

- Kanal yeniden `SUBSCRIBED` olduğunda bir kez `COMPANY_DATA_KEY` invalidate edilir. Böylece arada kaçan sinyaller kapanır: bilgisayarın uyuması, ağ kopması gibi.
- Mevcut periyodik yenilemeler (`staleTime`, `refetchOnWindowFocus`, tutuş 60 sn) **yedek olarak aynen kalır**.

### 3.4 Panel kendisi düzenlerken

- Panel tutuşu kendisindeyken başka kaynaktan sinyal gelebilir (aynı hesap başka sekmede, telefonda). Gelen yeniden çekme, ölçü düzenleyicideki kaydedilmemiş yerel durumu **ezmemeli**.
- Bugün `refetchOnWindowFocus` ile aynı durum zaten oluşuyor. Düzenleyicinin buna nasıl davrandığını kodda doğrula ve rapora yaz.
- Ezme riski varsa düzeltme yazma, **dur ve PM'e dön**.

### 3.5 Arayüz

- Sipariş ekranındaki tutuş satırı (`OrderEditHold.vue`), tutuş başkasındayken ve o sipariş için bu oturumda sinyal alınmışsa sonuna ` · son değişiklik 14:03` ekler. Saat yerel, `HH:MM` biçiminde.
- Sinyal alınmadıysa ek yoktur. Uydurma saat gösterilmez.
- Metin `locales`'tan gelir. Arayüzde "kilit" kelimesi geçmez (D1 kuralı).
- Başka görsel değişiklik yok: canlı rozeti, animasyon yok.

### 3.6 Maliyet notu

Her sinyal tam `sync_pull` demektir. Bugünkü veri boyutunda kabul edildi. Veri büyüyünce artımlı çekme ayrı tur olur; bu turda yazılmaz.

## 4. Commit'ler

1. `feat: Web canli B1-1 sunucu degisti sinyali (sync_push + tutus) + kanal politikasi`
2. `feat: Web canli B1-2 panel canli yenileme + tutus satirinda son degisiklik`

**Push edilmez.** Migration uzağa uygulanmaz; bu PM'in işi ve sahibinin onayıyla yapılır.

## 5. Dev doğrulaması

- `supabase/tests/web_live_signal.test.sql` yazıldı. Yerelde Docker yoksa koşulmadığını rapora yaz.
- Panel: `npm run build` ve `npm run lint` temiz. Panelde birim test altyapısı varsa sinyal işleyici için test yaz: kendi `client_id` yok sayılır, 1 sn toplama, kopma sonrası tek invalidate.
- Mobil kodu değişmedi: `git diff --stat mobile/` boş.
- `shared/` değiştiyse `mobile`'da `npx tsc --noEmit` temiz ve `npx jest` tamamı geçiyor.

## 6. PM doğrulaması

1. Migration canlıya uygulanır. Önce sahibinin onayı alınır.
2. pgTAP uzakta `TAPSONUC` yöntemiyle koşulur, iz kalmadığı kontrol edilir.
3. Arslan Perde'de panelde bir sipariş açılır, emülatörde 1.0.21 tablet aynı siparişte ölçü girer:
   - panel **sayfa yenilemeden** ≈5–7 sn içinde değişikliği gösterir;
   - tutuş satırında "son değişiklik" saati görünür.
4. Ağ sekmesinde:
   - panelin kendi yazımı ikinci bir `sync_pull` doğurmaz;
   - art arda yazımlar 1 sn toplamayla tek çekmeye iner.
5. Panel sekmesi uyutulur ya da ağ kesilip açılır → kaçan değişiklik gelir.
6. Başka firmanın konusuna abonelik reddedilir (pgTAP 5 ve tarayıcıdan bir deneme).
7. Mevcut akışlarda regresyon yok: panel formları, ölçü düzenleyici, tablet senkronu.
8. Test verisi temizlenir, sonra push edilir.
