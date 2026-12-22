# Teslim Revize BB — Marka 1: marka tablosu (veri katmanı) — 2026-12-22

**Durum:** BİTTİ 2026-12-22 (BB fd00c08 + BB2 3f94760, uzakta uygulandı, emülatör + panel doğrulandı).
**Kaynak:** perdeci revizeleri 12-22 madde 4 (marka çiftleri) + sahibi kararları (vault notu `perdeci-revizeleri-2026-12-22`): ayrı **marka tablosu** (firma geneli, tedarikçi bilgisiyle); **model ayrı tablo DEĞİL**; katalogda marka listeden seçilir, tablette yalnız adla hızlı ekleme, ayrıntılar panelden; Markaları birleştir tablet + panel. İş iki tur: **BB = veri** (bu contract), **BC = ekranlar** (marka seçimi, benzerlik uyarısı, model önerisi, birleştir, panel marka ekranı).

**Bu turda ekran YOK.** Kullanıcı hiçbir fark görmez; katalog bugünkü gibi `fabrics.brand` metnini gösterir. Amaç: marka tablosu bulutta ve tablette var, her katalog kaydı bir markaya bağlı, eski istemci bozulmuyor.

**Kural hatırlatması (CLAUDE.md):** bulut şeması yalnız EKLEME ile değişir: yeni tablo, null olabilen yeni sütun; `fabrics.brand` silinmez, adı/anlamı değişmez. Play'deki eski tablet (yalnız `brand` metni bilen) bu revizeden sonra da senkron yapabilmeli; sürüm kapısı (`app.min_client_schema()`) YÜKSELTİLMEZ. Yükseltmeden yapılamayan bir şey çıkarsa dur, PM'e dön.

Dev push etmez, migration'ı uzağa uygulamaz (PM uygular), emülatöre/Gradle'a dokunmaz, paket eklemez. Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

## 1. Ortak anahtar (tek tanım, iki dil)
- `shared/domain/brand.ts`: `brandKey(name: string): string`. Sıra: trim → Türkçe harf katlama `İ I ı → i`, `Ç ç → c`, `Ğ ğ → g`, `Ö ö → o`, `Ş ş → s`, `Ü ü → u` → küçük harf (yerel ayarsız, katlamadan SONRA ASCII) → `[a-z0-9]` dışındaki her şey silinir. Örnek: "Dowry Art" = "DowryArt" = "dowryart"; "Taç" = "Tac" = "TAÇ" = "tac"; "A-OK" = "AOK" = "Aok" = "aok"; "Winplus" = "WinPlus".
- SQL karşılığı `app.brand_key(text) returns text` (immutable, `translate` + `lower` + `regexp_replace`), birebir aynı sonuç. Aynı örnek listesi iki tarafta da test edilir (TS jest; SQL için migration testinin desenine uy, yoksa PM'in uzakta çalıştıracağı doğrulama sorgusu olarak `supabase/` altına bir `.sql` dosyası).
- Benzerlik (tek harf farkı) bu turda YOK, BC'de.

## 2. Bulut (yeni migration, yalnız ekleme)
1. **`public.brands`:** `id uuid pk`, `company_id uuid not null → companies`, `name text not null`, `supplier_name text`, `phone text`, `email text`, `address text`, `note text`, `created_at timestamptz not null`, `archived_at timestamptz`, `deleted boolean not null default false`, `updated_at`, `updated_by → members`, `row_version bigint not null`, `unique (company_id, id)`, `sync_txid` ve row_version/updated_at tetikleri `fabrics` ile AYNI desen. Ad için veritabanı tekilliği YOK (birleştirme akışı geçici çift taşıyabilir).
2. **RLS:** `fabrics` ile aynı: firma üyeleri okur, yalnız yönetici (`app.is_owner()`) yazar.
3. **`fabrics.brand_id uuid null`**, `(company_id, brand_id) → brands (company_id, id)` yabancı anahtar. `fabrics.brand` metni KALIR ve her zaman bağlı markanın `name`ine eşit tutulur (eski istemci bunu okur).
4. **Tetik (`fabrics` before insert or update):** kural "metin ile bağ çelişirse metin kazanır" (eski istemci yalnız metin yazar):
   - `brand_id` null ise → markayı metinden çöz;
   - `brand_id` dolu ama `app.brand_key(NEW.brand) <> app.brand_key(bağlı markanın name)` ise → metinden çöz;
   - aksi hâlde dokunma, yalnız `NEW.brand := bağlı markanın name` (yazılış birliği).
   - **Metinden çözme:** aynı firmada, silinmemiş markalar içinde önce büyük/küçük harf duyarsız tam eşleşme, yoksa `brand_key` eşleşmesi (birden çoksa en eski `created_at`), yoksa YENİ marka oluştur (`name` = trimlenmiş metin, `created_at = now()`, diğer alanlar null; row_version/sync_txid desenine uygun). Sonra `NEW.brand_id` ve `NEW.brand := marka.name`.
   - Arşivlenmiş marka da eşleşir (kayıt arşivdeki markaya bağlanabilir); silinmiş (`deleted`) eşleşmez.
5. **Senkron:** `brands` `sync_pull` ve `sync_push` tablo dizilerine **`fabrics`ten ÖNCE** eklenir; push'ta yetki dalı katalogla aynı (yalnız yönetici). İmza değişmez.
6. **Taşıma (aynı migration, mevcut veri):** her firma için `fabrics` (silinmemiş, arşivli dahil) markaları **bugünkü katalog gruplamasıyla** gruplanır: trim + büyük/küçük harf duyarsız (`brand_key` DEĞİL — "Taç"/"Tac" ayrı kalır, birleştirmeyi perdeci BC'de seçer). Grup başına bir marka; `name` = gruptaki en eski kaydın yazılışı (bugünkü `groupNames` kuralı), `created_at` = o kaydın `created_at`i. Bütün `fabrics.brand_id` doldurulur, `brand` metni marka adına eşitlenir. Satır sürümleri ve `sync_txid` desenine uyulur ki tabletler değişen kayıtları artımlı çekişte alsın.
7. **Hesap silme / otomatik silme / test verisi silme:** `brands` silme listelerine eklenir (`fabrics`ten SONRA, FK sırası): `20261208000000_account_deletion.sql`, `20261209000000_auto_deletion.sql` fonksiyonları `create or replace` ile, varsa `delete_company_data.sql` betiği.

## 3. Eski istemci (doğrulanacak, varsayılmayacak)
Dev, mevcut tablet senkron eşlemesini okuyup şunları KODDAN doğrular ve rapora yazar (gerekirse test):
- Çekişte yanıtta bilinmeyen tablo anahtarı (`brands`) eski istemciyi bozmuyor (yok sayılıyor).
- Çekişte `fabrics` satırındaki bilinmeyen sütun (`brand_id`) eski istemciyi bozmuyor.
- Eski istemcinin itişi (`brand_id` göndermez) güncellemede bağı silmez (push yalnız gönderilen sütunları yazar — doğrula), eklemede tetik bağlar.
- Panelin bugünkü katalog yazımı (`brand_id` göndermez) aynı tetikle bağlanır.
Bunlardan biri tutmuyorsa DUR, PM'e dön (kapı kararı sahibinde).

## 4. Tablet (yerel)
1. Yeni SQLite migration (sıradaki sürüm): `brands` tablosu (bulut sütunlarının yerel karşılığı, mevcut katalog tablolarının deseni) + `fabrics.brand_id` (null). **Yerelde taşıma YOK:** kimlikler sunucuda üretilir, tablet çekişle alır (iki tarafta ayrı UUID üretilip çift marka oluşmasın).
2. Senkron eşlemesi: `brands` çekilir/itilir (`fabrics`ten önce), `fabrics.brand_id` taşınır. Yerelde yeni katalog kaydı bu turda `brand_id` null itilir; sunucu tetiği bağlar ve satır çekişle geri gelir.
3. Alan modeli: `shared/domain/catalog.ts` (ya da `brand.ts`) `Brand` tipi; `Fabric`e `brandId: string | null`. Store/`loadAll` markaları yükler. Ekran değişmez.
4. Yedek Al / Geri Yükle: `brands` yedeğe girer; markasız eski yedek geri yüklenince patlamaz (`brand_id` null kalır, ilk senkronda sunucu bağlar).
5. Senkron göstergesi, çakışma ve red yolları mevcut desende; yeni red nedeni uydurulmaz.

## 5. Panel
Bu turda yalnız tip/okuma uyumu: panel `fabrics` okurken `brand_id` gelmesi bir şeyi bozmasın; panel `brands`ı henüz göstermez. Panelin katalog yazımı değişmez (tetik bağlar).

## Testler
- `brandKey`: yukarıdaki örnekler + boş/boşluk + rakam ("Mercan 50" → "mercan50").
- SQL: `app.brand_key` aynı örnekler; tetik: yeni metin → yeni marka; "DowryArt" metni, "Dowry Art" markası varken → ona bağlanır ve metin "Dowry Art" olur; `brand_id` dolu + uyumlu metin → dokunulmaz; eski istemci metni değiştirir → yeniden çözülür; silinmiş marka eşleşmez. (Proje SQL testlerini nasıl yapıyorsa o desen; yoksa PM'in uzakta çalıştıracağı doğrulama betiği.)
- Tablet: migration testi (önceki sürüm → yeni, veri korunur, `brand_id` null), senkron eşleme testi (brands gidiş/dönüş, `fabrics`ten önce), yedek testi (markalı ve markasız yedek).
- Mevcut testler yeşil.

## Kabul (PM)
1. PM migration'ı uzağa uygulamadan önce taze yedek alır; uygular.
2. Uzakta: perdecinin firmasında marka sayısı = bugünkü gruplu marka sayısı; `fabrics.brand_id` null sayısı 0; çiftler (Taç/Tac, Dowry Art/DowryArt …) AYRI markalar olarak duruyor.
3. Emülatör release APK: girişte çekiş sonrası yerel DB'de `brands` dolu, `fabrics.brand_id` dolu (DB dökümü); katalog ekranı bugünkü gibi; tablette yeni kayıt (mevcut markayla + yeni markayla) → senkron sonrası uzakta bağlı, yeni marka satırı oluşmuş ve tablete inmiş.
4. Panel katalogdan kayıt ekle/düzenle → uzakta bağlı.
5. Eski istemci: önceki sürüm APK (push edilmiş son sürüm) ile senkron hatasız; o istemciden eklenen kayıt uzakta bağlı.

## Rapor
Commit hash(ler)i, migration dosya adı, yerel şema sürümü (önce → sonra), §3 doğrulamalarının sonucu (dosya:satır), değişen dosyalar, test sayısı (önce → sonra), contract dışı gözlemler.

Commit: `Teslim BB: ...` (bir ya da birkaç). Commit öncesi `mobile/`: `npx tsc --noEmit` + `npx jest`; `panel/`: `npm run build` + `npm run lint` temiz.

## BB2 — Sürüm yükseltmesinde tam çekiş (PM bulgusu, 2026-12-22)
**Sorun (emülatörde görüldü + koddan):** Uzak migration uygulandıktan sonra eski sürüm (şema 27) senkron yapınca `brands` satırlarını yok sayar ama imleci ilerletir (`engine.ts:278`). Tablet yeni sürüme (28) geçince `runTurn` saklı imleçle devam eder (`engine.ts:314`), markalar bir daha hiç inmez; `fabrics.brand_id` değerleri de inmez (o satırlar da imleç gerisinde). Perdeci güncellemeden önce mutlaka eski sürümle senkron yapacak, yani bu kesin yaşanır.
**Çözüm:**
1. Senkron önbelleği imlecin hangi yerel şema sürümüyle alındığını saklar (ör. `cursorSchema`). İmleç yazılan her yerde o anki `CURRENT_SCHEMA_VERSION` da yazılır.
2. `runTurn` (ilk eşitleme yapılmış dalda): `cursorSchema` yoksa ya da `CURRENT_SCHEMA_VERSION`dan küçükse, önce bekleyenler itilir (bugünkü sıra), sonra çekiş `cursor = null` ile yapılır (tam çekiş; `engine.ts:358`deki ret yolunun kullandığı mekanizma). Bitince imleç + `cursorSchema` yazılır; sonraki turlar artımlı.
3. Önbellekte alan olmayan mevcut kurulumlar (bugün sahadaki tablet) "eski" sayılır: güncellemeden sonraki ilk turda bir kez tam çekiş.
4. Tam çekiş bekleyen yerel değişikliği ezmemeli: itme önce yapılır; itme reddi/çevrimdışı durumunda bugünkü davranış neyse o (çekiş yapılmıyorsa yapılmaz). Bunu koddan doğrula, raporda dosya:satır.
5. Testler: eski önbellek (alan yok) → tam çekiş `null` imleçle çağrılır; `cursorSchema` güncel → artımlı; `cursorSchema` eski → tam çekiş, sonra güncellenir; tam çekişte `brands` yerelde dolar ve `fabrics.brand_id` yazılır.

