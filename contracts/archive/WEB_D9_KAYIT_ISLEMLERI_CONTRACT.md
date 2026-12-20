# Web D9: Kayıt işlemleri — Arşivle · Arşivden Çıkar · Sil — Contract

**Tarih:** 2026-12-20 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-20). D9a `c8eb4f1` + D9b `92ab5a9`. PM doğrulaması (canlı DB + release APK, emülatör): jest 2876/2876, tsc temiz, panel build + lint temiz. Panelden #2 arşivle → DB `archived_at` dolu, tablette listeden kalktı; Arşiv sayfasından Arşivden Çıkar → `archived_at` NULL, tablette geri geldi. Panelden #3 sil → sipariş + odalar + pencereler `deleted`. Tablette tutulan #4/#5'te panel işlemi yazmadan durdu ("... Tablet tarafından düzenleniyor"); Devral sonrası müşteri silindi → müşteri + 4 sipariş `deleted`, ad/telefon/adres boşaldı, tablette kalktı. Tablet regresyonu: tabletten arşivle + Arşiv ekranından çıkar DB'ye ulaştı, onay metni aynı. Gözlem (sonraya): tablet tutuşlarının süresi yok, tablette sipariş açılıp kapatılınca da kalkmıyor; unutulan tutuş panel silmesini Devral'a kadar engeller. Denenmeyen: tabletten kalıcı silme (D9'da kodu değişmedi).
**Kaynak:** Sahibi 2026-12-20: "panelde sipariş silme, müşteri silme gibi aksiyonlar yok". PM önerisi (onaylı): tabletle aynı üç işlem birlikte (arşivle, arşivden çıkar, sil), tablet kuralları, ek olarak tablette açık sipariş panelden silinmez/arşivlenmez.

Dev push etmez, uzağa uygulamaz. **Sunucu değişikliği yok. Tablet davranışı değişmez** (yalnız store mantığı shared'e taşınır, §3). Kod İngilizce, arayüz Türkçe. Contract dışı bir şey gerekirse durur, PM'e döner.

**Mock zorunlu:** elle denemeler yalnız `VITE_USE_MOCKS=true` ile, bayrak komut satırında. İstek `supabase.co`'ya gidiyorsa hemen durdur. Mock, gerçek sunucunun reddini (`edit_held`) taklit edebilmeli (D3 dersi).

---

## 0. Amaç

Panelde müşteri ve sipariş için tabletteki üç kayıt işlemi: **Arşivle**, **Arşivden Çıkar**, **Sil** (kalıcı). Davranış, metinler ve yerler tabletle aynı.

## 1. PM'in koddan doğruladıkları

- **Tablet kuralları:**
  - `mobile/src/store/archiveCustomer.ts`: müşteri + **aktif** siparişleri aynı damgayla arşivlenir; önceden kendi başına arşivlenmiş siparişin damgası değişmez.
  - `restoreFromArchive.ts`: müşteriyi çıkarınca yalnız müşterinin damgasını taşıyan siparişler çıkar. Siparişi çıkarınca müşterisi arşivliyse müşteri de çıkar, diğer siparişlerine dokunulmaz.
  - Silme (`deleteCustomer.ts`, `deleteOrder`): engel yok (Teslim S1b: arşivli, imzalı, kilitli her kayıt silinir). Müşteri silinince önce siparişleri silinir. Sipariş numarası geri verilmez.
- **Onay metinleri** (tablette `Alert`):
  - Müşteri arşivle: başlık "Müşteri arşivlensin mi?", gövde "{ad} arşivlenir. Listeden kalkar, kaydı durur."
  - Sipariş arşivle: başlık "Sipariş arşivlensin mi?", gövde "Sipariş {no} arşivlenir. Listeden kalkar, kaydı durur."
  - Müşteri sil: başlık "{ad} silinsin mi?", gövde `customerDeleteMessage(orderCount, countSignedContracts(...))`.
  - Sipariş sil: başlık "Sipariş {no} silinsin mi?", gövde `orderDeleteMessage(contract)`.
  - Silme metinleri zaten `shared/domain/deletion.ts`'te. Arşiv metinleri tablet ekranında; shared'e alınabilir (dev'in kararı, tablet metni değişmez).
- **Yerler (tablet):** Müşteri detayında müşteri için Arşivle / Sil, sipariş satırında Arşivle / Sil. Arşiv ekranında Arşivden Çıkar / Sil.
- **Satırlar:**
  - Siparişin bütün satırları `flattenOrder` (`shared/persistence/rows.ts`) ile açılır, silinmiş hali `tombstoneEntryOf` (`shared/persistence/tombstone.ts`) ile yazılır. `orderChangeRows(before, after)` (`shared/sync/orderRowsDiff.ts`) aynı kuralı kullanır.
  - Arşiv yalnız `archived_at` sütunudur (kısmi UPDATE yolu, D2e).
- **Sunucu:**
  - `sync_push`, başka bir istemcinin tuttuğu siparişe ve çocuklarına yazmayı `edit_held` ile reddeder (`20261218000000_web_d2.sql` ~199/229).
  - Silinen siparişin tutuşunu düşürür (~308).
  - Müşteri satırına tutuş denetimi **yoktur**.
  - Satırlar tek tek kabul/ret edilir: tek istekte **kısmi** sonuç olabilir.

## 2. Kapsam

### 2a. Yerler
- **Müşteri detayı (aktif müşteri):** müşteri için Arşivle ve Sil (mevcut Düzenle'nin yanında; tablet gibi ⋮ menüsü ya da düğme, panelin mevcut desenine göre dev önerir). Sipariş listesinde her satırda Arşivle ve Sil.
- **Müşteri detayı (arşivli müşteri):** Arşivden Çıkar ve Sil. Sipariş satırlarında: arşivli siparişte Arşivden Çıkar, hepsinde Sil.
- **Arşiv sayfası** (`/archive`): müşteri kartlarında ve sipariş satırlarında Arşivden Çıkar ve Sil.
- **Sipariş detayı:** eklenmez (tablet parity). Ölçü ekranı da eklenmez.
- Müşteri silinince ya da arşivlenince müşteri detayından Müşteriler listesine dönülür (tablet `router.back()`). Diğer işlemlerde sayfada kalınır, liste tazelenir.

### 2b. Onay
Panelin `useConfirm` penceresi, §1'deki başlık ve gövde metinleri, düğmeler "Vazgeç" ve "Arşivle" / "Sil". Silmede düğme tehlike renginde. Arşivden Çıkar onaysız (tablet gibi).

### 2c. Kim yapabilir
**Sahibi kararı 2026-12-20:** web paneli yöneticinin alanıdır; çalışan ileride yalnız tableti kullanır (panel erişimi ve yetki modülü sonraya). Bu yüzden üç işlem panelde **yalnız yöneticide** görünür, salt okunur hesapta da gizli: D8 `useCatalogAccess` ile aynı kural (owner + aktif + `read_only` değil), tercihen genel adlı tek composable, katalog da ona bağlanır.

### 2d. Tablette açık sipariş (yeni kural)
- Başka bir cihazın düzenleme tutuşu olan sipariş için Arşivle ve Sil yapılmaz. Mesaj: "Bu sipariş şu an {kim · cihaz} tarafından düzenleniyor." Mevcut tutuş bilgisi (`useOrderEditHold` / şirket verisi) kullanılır; dev nereden okunacağını bulur.
- **Müşteri silme / arşivleme:** müşterinin herhangi bir siparişinde başkasının tutuşu varsa işlem başlamaz, aynı mesaj o siparişin numarasıyla.
- **Yarış koruması (sunucu yine reddederse):**
  - İki adımda yaz: önce sipariş satırları, **hepsi kabul edildiyse** müşteri satırı.
  - Sipariş adımında bir ret gelirse müşteri satırı gönderilmez, kullanıcıya `edit_held` mesajı gösterilir. Kabul edilen siparişler silinmiş/arşivlenmiş kalır; geri alma yok. Tablet de bunları siparişler tek tek işlenmiş gibi görür.
  - Panelin kendi tutuşu (o sipariş panelde bu oturumda açıksa) engel değildir.

### 2e. Arşivden Çıkar
Tablet `unarchiveCustomer` / `unarchiveOrder` kuralı birebir (damga eşleşmesi, sipariş çıkınca müşteri de çıkar). Tutuş denetimi gerekmez, sunucu reddederse mesaj gösterilir.

## 3. Shared: kural tek yerde

Tablet store'larındaki karar mantığı saf fonksiyonlara alınır (ad ve dosya dev'in, D8 `catalogWrite` gibi). Örneğin:
- `archiveCustomerPlan(customer, orders, at)` → güncellenen müşteri + siparişler;
- `unarchiveCustomerPlan`, `unarchiveOrderPlan`;
- `orderDeleteRows(order)` → `flattenOrder` + `tombstoneEntryOf`;
- `customerDeleteRows(customer, orders)` → sipariş satırları ve müşteri tombstone'u **ayrı gruplar** halinde (§2d iki adım).

Tablet store'ları bu fonksiyonları çağırır, davranışı **değişmez** (mevcut `archiveCustomer.test`, `restoreFromArchive.test`, `deletion.test` değişmeden geçer). Panel aynı fonksiyonlardan geçip `useCompanyWrite` ile yazar. Yeni yazım yolu açılmaz.

## 4. Kapsam dışı
- Silmeyi geri alma, çöp kutusu.
- Toplu seçim / toplu silme.
- Sipariş detayı ve ölçü ekranında bu düğmeler.
- Sunucu tarafında müşteri silmeyi tek işlemde (atomik) yapan bir RPC: gerekirse ayrı karar.

## 5. Testler / doğrulama (dev)
1. Mobile `npx tsc --noEmit` + `npx jest` (tablet testleri değişmeden geçer). Panel `npm run build` + `npm run lint`.
2. Jest (shared):
   - Arşiv planı: aktif siparişler müşteri damgasıyla; önceden arşivli olanın damgası korunur.
   - Arşivden çıkarma: yalnız eşleşen damga çıkar; sipariş çıkınca müşteri de çıkar.
   - `orderDeleteRows`: siparişin bütün satırları `deleted`, kişisel sütunlar boş; imzalı sözleşme satırları dahil.
   - `customerDeleteRows`: iki grup, müşteri satırı ayrı.
   - Arşiv satırı yalnız `archived_at` gönderir.
3. Mock'ta elle:
   - Müşteri arşivle → Arşiv'de görünür → Arşivden Çıkar → geri döner, önceden kendi başına arşivlenen sipariş arşivde kalır.
   - Sipariş arşivle ve sil.
   - Müşteri sil (siparişleriyle; imzalı siparişte uyarı metni).
   - Mock tutuşlu siparişte Sil ve Arşivle → mesaj, yazım yok.
   - Mock `edit_held` reddiyle müşteri sil → müşteri satırı gönderilmedi, mesaj.
   - Salt okunur hesapta düğme yok.

## 6. Alt görevler (ayrı commit)
- **D9a** shared: §3 fonksiyonları + testler, tablet store'ları onları kullanır.
- **D9b** panel: §2 düğmeler, onaylar, tutuş denetimi, iki adımlı yazım, mock reddi.

## 7. PM doğrulaması
1. Canlı panel (test müşterisi, sahibinin firması), DB okumasıyla:
   - Sipariş arşivle → `archived_at` dolu.
   - Arşivden çıkar → `null`.
   - Sipariş sil → sipariş + çocukları `deleted = true`.
   - Müşteri sil → siparişleri ve müşteri `deleted = true`, kişisel alanlar boş.
2. Tablet (release APK HEAD):
   - Panelde silinen/arşivlenen tablette kaybolur, çıkarılan geri gelir.
   - Tablette açık siparişi panelden silmeye çalışınca mesaj, DB'de değişiklik yok.
3. Tablet regresyonu: tablette arşivle / çıkar / sil eskisi gibi, DB'ye gidiyor.
4. Sonra push.
