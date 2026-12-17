# Web D1: Düzenleme tutuşu (bulut + tablet + panel görünümü) — Contract

**Tarih:** 2026-12-17 · **PM:** Opus · **Dev:** Sonnet
**Durum:** TASLAK. Sahibinin "devret" demesi bekleniyor.
**Kaynak:** vault `perde-app-faz2-tasarim.md` §9.10, "Düzenleme kilidi GÜNCELLEME" (2026-12-17) ve "Dilim 2 sırası". Aşama 2 dilim 2'nin ilk turu. Panelden yazma (formlar) D2'de.

Dev push etmez, uzağa uygulamaz (migration yalnız yerel Supabase'te, `npx supabase@3.4.0 test db`). Contract dışı bir şey gerekirse durur, PM'e döner.

---

## 0. Amaç ve sınır

Panel siparişe yazmaya başlamadan önce **bir siparişi aynı anda yalnız bir istemcinin düzenlemesi** sağlanır. Bugün tablet buluta "son yazan kazanır" ile yazıyor. Panel bir düzeltme yaparsa, aynı siparişi açık tutan tablet onu sessizce ezer.

Bu turda:
- Bulutta sipariş başına bir **düzenleme tutuşu** (kişi + istemci) tutulur.
- Tablet siparişi açınca tutuşu alır. Tutuş başkasındaysa siparişi salt okunur gösterir.
- Panel her siparişte tutuşun kimde olduğunu gösterir. Yönetici "Düzenlemeyi Devral" ile tutuşu alabilir.
- Sunucu, tutuşu başkasında olan siparişe tabletin gönderdiği satırları reddeder.

**Bu turda yok:**
- Panelden siparişe yazma (D2).
- Atama ekranı ve atamayla otomatik tutuş (çalışan dilimi).
- Çevrimdışı birleştirme, tutuş geçmişi (sahibi: şimdilik yok).

**Ad kuralı:** arayüzde "kilit" kelimesi geçmez. Tablettaki "Kilitle" (`locked_at`, sipariş tamamlandı) ayrı kavramdır.
- Görünen metinler: "Sahada: <kişi> · Tablet", "Düzenleniyor: <kişi> · Panel", "Düzenlemeye Aç", "Düzenlemeyi Devral".
- Kodda: `order_edit_holds`, `EditHold`, `claim` / `release`.

## 1. Bulut (yeni migration, ekleyerek)

### 1a. Tablo `public.order_edit_holds`

| Sütun | Tip | Not |
|---|---|---|
| `order_id` | uuid PK | `(company_id, order_id)` → `orders (company_id, id)` |
| `company_id` | uuid not null | |
| `member_id` | uuid not null → `members` | tutan kişi |
| `client_kind` | text check in (`'tablet'`, `'web'`) | |
| `client_id` | uuid not null | istemci kimliği (§2a, §3a) |
| `claimed_at` | timestamptz not null default now() | "ne zamandır" |
| `expires_at` | timestamptz null | tablet: `null` (süresiz), web: `now() + 30 dk` |

- **RLS:** firma üyeleri kendi firmasının satırlarını `select` eder (siparişi görebildiği ölçüde, `orders` RLS'iyle aynı süzgeç). Doğrudan `insert`, `update` ve `delete` yoktur; yazma yalnız aşağıdaki RPC'lerle olur (security definer, `search_path = ''`).
- Süresi geçmiş satır (`expires_at < now()`) **boş sayılır**. Silme işini RPC'ler yapar, zamanlanmış iş yok.
- Tablo `sync_pull` / `sync_push` tablolarına **girmez**. Tablet yerel DB'si ve `CLOUD_SCHEMA_VERSION` değişmez.

### 1b. RPC'ler

Hepsi `app.company_writable()` ve sipariş görünürlüğünü denetler. Görünmeyen sipariş `not_visible` hatası verir.

- **`order_edit_claim(p_order uuid, p_client_kind text, p_client_id uuid, p_takeover boolean default false) returns jsonb`**
  - Tutuş boş, süresi geçmiş ya da aynı `client_id`'deyse tutuş bu istemciye yazılır. Aynı istemcide `expires_at` tazelenir, `claimed_at` korunur.
  - Başkasındaysa ve `p_takeover` doğru ve `app.is_owner()` ise tutuş devralınır, `claimed_at = now()` olur.
  - Döner: `{ "held_by_me": bool, "holder": { "member_id", "full_name", "client_kind", "claimed_at", "expires_at" } | null }`.
  - Sipariş tamamlanmışsa (`locked_at` dolu) tutuş verilmez: `held_by_me: false`, `holder: null`. Tablet tamamlanmış siparişi zaten salt okunur açar; açmak için önce "Düzenlemek için aç" der, o yazım tutuşu alır (§2c).
- **`order_edit_release(p_order uuid, p_client_id uuid) returns void`:** yalnız tutuş bu `client_id`'deyse siler. Değilse sessizce hiçbir şey yapmaz.
- **`order_edit_status(p_order uuid) returns jsonb`:** `holder` (yukarıdaki biçim) ya da `null`. Panel bunu kullanır.

### 1c. `sync_push` ekleri

- Yük isteğe bağlı `client_id` alır. **Yoksa davranış bugünkü gibidir** (eski tablet sürümü bozulmaz). Sürüm kapısı bu turda yükselmez, panel yazmaya başlayınca (D2) yükselir.
- `client_id` varsa: siparişin kendisi ya da ona bağlı satır (oda, pencere, parça, katman, ek kalem, rustik, aksesuar, ödeme, sözleşme, fiyat satırları) için, siparişin geçerli tutuşu **başka bir `client_id`'deyse** satır reddedilir: `reason: 'edit_held'`, `detail: "<ad> düzenliyor"`. Tutuş boşsa satır kabul edilir; tutuş alınmaz, onu tablet `claim` ile yapar.
- Sipariş satırı `locked_at` dolu olarak kabul edilince (sipariş tamamlandı) o siparişin tutuşu silinir.
- Sipariş silinince (`deleted = true`) tutuşu silinir.

### 1d. Testler (pgTAP)

Yeni `supabase/tests/edit_holds.test.sql`, fixture deseni `sync.test.sql`'den. En az şunları kapsar:
- Boş tutuşu alma, aynı istemcide tazeleme.
- Başkasındayken red; yönetici devralırken kabul, çalışan devralırken red.
- Web tutuşu 30 dk sonra boş sayılır, tablet tutuşu süresiz.
- `release` yalnız sahibine çalışır.
- Başka firmanın siparişi görünmez.
- `sync_push`:
  - `client_id` yokken eski davranış.
  - Başkası tutarken `edit_held` reddi, çocuk satırlar dahil.
  - `locked_at` ile tutuşun silinmesi.
- RLS: doğrudan yazım reddedilir.

## 2. Tablet (`mobile/`)

### 2a. İstemci kimliği

İlk açılışta rastgele bir UUID üretilir ve cihazda kalıcı saklanır (mevcut güvenli depolama ya da ayar tablosu; dev mevcut deseni seçer). Çıkış Yap ile silinmez. Yalnız `remote/` modülü kullanır.

### 2b. Tutuşu alma ve bırakma (yalnız `remote/` modülünde, CLAUDE.md kural 5)

- **Sipariş açılınca** (ölçü ekranı ya da Özet, hangisi önce açılırsa) ve sipariş tamamlanmamışsa: internet varsa `order_edit_claim(id, 'tablet', clientId)`.
  - `held_by_me` → normal düzenleme.
  - Değilse → sipariş **salt okunur**. Kilitli siparişteki salt okunur ölçü ekranı ve Özet davranışı yeniden kullanılır, yeni salt okunur ekran yazılmaz. Üstte şerit: "Düzenleniyor: <ad> · Panel" ya da "Sahada: <ad> · Tablet". Şeritte "Yenile" bulunur, `claim`'i yeniden dener.
  - İnternet yoksa ya da çağrı başarısızsa → **düzenlemeye izin verilir** (sahibi kararı: sahayı engelleme). Sunucu gerekirse gönderimi reddeder (§2d).
- **Öne gelişte** açık sipariş varsa `claim` yeniden denenir. Bu sırada devralınmışsa ekran salt okunura geçer.
- **"Düzenlemeye Aç":** sipariş başlığının menüsünde (ölçü ekranı ve Özet). `release` çağrılır, sipariş salt okunur olmaz ama şerit "Düzenlemeye açıldı" der. Siparişe yeniden yazılınca tutuş tekrar alınır.
- **Tamamlama:** sunucu tutuşu siler (§1c), tablet ayrıca çağrı yapmaz.
- **"Düzenlemek için aç"** (tamamlanmış siparişi açma) sonrası `claim` yapılır.
- **Yeni sipariş:** ilk senkronda sipariş bulutta oluştuktan sonra `claim` yapılır.

### 2c. `sync_push`'a `client_id`

Push yüküne `client_id` eklenir.

### 2d. `edit_held` reddi

`RejectReason`'a `'edit_held'` eklenir. Reddedilen satırlar mevcut red akışıyla gösterilir.
- Metin: "Bu siparişi <ad> düzenliyor; değişiklikleriniz gönderilmedi."
- Sipariş ekranı salt okunura geçer.

Reddedilen yerel değişiklik bugünkü red davranışıyla aynı kalır: yerel kalır ve kullanıcı görür. Panelin değişikliğini ezmez.

### 2e. Testler (jest)

- `claim` sonucuna göre salt okunur kararı (saf fonksiyon).
- `edit_held` red metni.
- `client_id`'nin yüke girmesi.
- İstemci kimliğinin kalıcılığı.

## 3. Panel (`panel/`)

### 3a. İstemci kimliği

Tarayıcı oturumu başına UUID, `sessionStorage`'da. Her sekme ayrı istemcidir.

### 3b. Sipariş sayfasında tutuş

- Sayfa başında, durum rozetinin yanında: `order_edit_status` sonucu.
  - "Sahada: <ad> · Tablet · <süre>" ya da "Düzenleniyor: <ad> · Panel · <süre>".
  - Süre "3 gündür", "2 saattir", "az önce" gibi okunur biçimde; hesap `shared/`'a yazılır ve test edilir.
  - Tutuş boşsa hiçbir şey görünmez.
- **"Düzenlemeyi Devral":**
  - Yalnız yönetici görür, yalnız tutuş başkasındayken.
  - Onay penceresi açar: "<ad> bu siparişi düzenliyor. Devralırsanız kaydedilmemiş değişiklikleri gönderilemez."
  - Onayda `order_edit_claim(..., 'web', clientId, true)`.
  - Panelin tutuşu sayfadayken her 10 dakikada bir tazelenir. Sayfadan çıkınca `release` çağrılır (çıkışta en iyi çaba).
  - Bu turda panelde düzenleme olmadığı için devralma, tableti salt okunura geçirmek ve kontrolü elde tutmak için kullanılır. Panelin tutuşu varken sipariş sayfasında "Düzenleniyor: siz · Panel" görünür, yanında "Bırak" düğmesi bulunur.
- Supabase çağrıları yalnız `src/lib/api.ts`'te. Mock karşılıkları yazılır.

## 4. Doğrulama (dev)

1. `npx supabase@3.4.0 test db`: yeni ve eski pgTAP testlerinin tamamı geçer (yerel Supabase).
2. `mobile/`: `npx tsc --noEmit` temiz, `npx jest` tamamı geçer.
3. `panel/`: `npm run build`, `npm run lint` temiz. Mock modunda tutuş satırı, Devral ve Bırak görünür.
4. Gerçek Supabase'e bağlanılmaz, migration uzağa uygulanmaz.

## 5. Kapsam dışı

- Panelden siparişe yazma (D2), sürüm kapısını yükseltme (D2).
- Atama ekranı ve atamayla otomatik saha tutuşu (çalışan dilimi).
- Sipariş listesinde tutuş rozeti. Yalnız sipariş sayfasında görünür. Gerekirse D2'de eklenir.
- Çevrimdışı alan bazlı birleştirme, tutuş geçmişi.

## 6. Alt görevler (her biri ayrı commit)

- **D1a:** migration + RPC'ler + `sync_push` ekleri + pgTAP (§1).
- **D1b:** tablet: istemci kimliği, claim/release, salt okunur geçiş, şerit, "Düzenlemeye Aç", `client_id`, `edit_held` (§2).
- **D1c:** panel: tutuş görünümü, Devral, Bırak, tazeleme (§3).

## 7. PM doğrulaması

- **Diff:** RPC'ler security definer + `search_path = ''`. Doğrudan tablo yazımı kapalı. `supabase-js` yalnız `remote/` ve `api.ts`'te.
- **Uzak migration:** PM gözden geçirip `db push --remote` ile uygular. Uygulama sonrası RLS denetimi yapılır.
- **Uçtan uca (emülatörde release APK + yerel panel, sahibinin hesabı; parolayı sahibi girer):**
  1. Tablette S1 Test #1'i "Düzenlemek için aç" ile aç. Panelde "Sahada: <ad> · Tablet" görünür.
  2. Panelde "Düzenlemeyi Devral" seç. Tablet öne gelince salt okunur olur ve "Düzenleniyor: <ad> · Panel" şeridi çıkar.
  3. Tablet internetsizken bir ölçü değiştirilir, internet açılınca gönderim `edit_held` ile reddedilir ve metin görünür.
  4. Panelde "Bırak" seç. Tablette "Yenile" ile düzenleme geri gelir.
  5. Siparişi tamamla (Kilitle). Paneldeki tutuş satırı kaybolur.
  6. Force-stop → aç: istemci kimliği aynı kalır, tutuş geri alınır.
- **Push:** doğrulama geçince PM yapar. Tablet sürümü (yeni AAB) Play'e sahibinin yüklemesiyle çıkar.

## 8. Sahibine sorular (devretmeden önce)

1. Devralınca tablette internetsizken yapılmış ve henüz gönderilmemiş değişiklikler **gönderilmez** (sunucu reddeder, tablette uyarı çıkar, değişiklik tablette kalır). Patron bilerek devraldığı için doğru davranış bu mu? Öneri: evet. Tersi, panelin düzeltmesini ezmek olur.
2. Panelin tutuşu panelde sayfa açık kaldıkça tazelenir, sekme kapanınca bırakılır, açık unutulursa 30 dk sonra düşer. Uygun mu?
3. Tablette "Düzenlemeye Aç" düğmesi sipariş başlığındaki menüde dursun mu? Öneri: evet. Ayrıca "Tamamlandı" yapmak da tutuşu kendiliğinden bırakır.
