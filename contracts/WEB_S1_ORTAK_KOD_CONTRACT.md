# Web S1: Ortak Kod (`shared/`) — Contract

**Tarih:** 2026-12-09 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (2026-12-09, sahibi: "devret").
**Kaynak:** vault `perde-app-faz2-tasarim.md` §9.10 (Aşama 2 sırası: salt okunur → düzenlenebilir → web'e özgü; "ortak kod ayrı tur değil, ilk tur dilim 1'in başı"). Sonraki turlar: S2 web veri + listeler → S3 sipariş detayı → S4 belgeler.

Dev push etmez, uzağa uygulamaz. Contract dışı gerekirse dur, PM'e dön.

---

## 0. Amaç ve sınır

Salt okunur web dilimi, tabletin domain nesnelerini (müşteri, sipariş, oda, pencere, katman, fiyat) ve belge HTML'ini **aynı kodla** kurmalı; aynı mantığın web'de ikinci kopyası yazılmaz. Bu tur o kodu kökte `shared/` klasörüne taşır, tablet ve panel oradan kullanır.

**Davranış değişmez.** Bu tur saf taşıma + iki küçük ayırma (§2, §3). Tablette kullanıcının gördüğü hiçbir şey değişmez; panelde yeni ekran yok (ekranlar S2'de).

Bulut şeması, Supabase, sürüm kapısı: dokunulmaz.

## 1. `shared/` yapısı

Kökte `shared/`. Kendi `package.json`'ı **yok** (dış bağımlılığı yok, olmayacak). İçi tabletteki adlarla aynı:

```
shared/
  domain/        ← mobile/src/domain/ (hepsi, testleriyle)
  drawing/       ← mobile/src/drawing/ içinden belge çizimi için gerekenler (§1b)
  documents/     ← render kodu (§1b)
  lib/           ← saf yardımcılar (§1b)
  persistence/   ← rows.ts, db.ts (yalnız arayüz), pulled rows tipleri, buildState (§3)
  sync/          ← mapping.ts
```

### 1a. Kural: `shared/` içinde neler olamaz

- Hiçbir paket import'u: `react`, `react-native`, `expo-*`, `@shopify/*`, `@expo-google-fonts/*`, `@supabase/*`, `node:*`, `vue`. `shared/` yalnız kendi içini (göreli yol) import eder.
- `mobile/` ya da `panel/` içine geri import yok.
- TS: iki projenin de derleyicisinden geçer. Panelin ayarları daha sıkı: `verbatimModuleSyntax` (yalnız tip olan import `import type` olmalı), `erasableSyntaxOnly` (enum, namespace, parametre özelliği yok; taramada yok), `noUnusedLocals`/`noUnusedParameters`.
- `console.warn` serbest (loadAll'daki yetim satır uyarısı kalır).

Bu kural bir testle korunur: mobile'daki `supabaseImportGuard.test.ts`'in yanına `sharedImportGuard.test.ts` — `shared/` altındaki her `.ts` dosyasının import'ları yalnız göreli yol olabilir, `../../mobile` / `../../panel` yok.

### 1b. Neler taşınır, neler tablette kalır

**Taşınır (git mv ile, geçmiş korunur):**
- `domain/` tamamı + testleri.
- `persistence/rows.ts`, `persistence/db.ts` (yalnız `Db` arayüzü, platformsuz).
- `persistence/applyRowOps.ts` içindeki `PulledRow` / `PulledRows` tipleri → `shared/persistence/pulledRows.ts`. `applyRowOps.ts` tablette kalır, tipleri oradan import eder.
- `remote/sync/mapping.ts` + `mapping.test.ts` → `shared/sync/`. (Supabase import etmiyor; uzak modül kuralı — CLAUDE.md kural 5 — `supabase-js` için, saf eşleme için değil.)
- `documents/`: `renderDocumentHtml.ts`, `renderContractHtml.ts`, `windowSketch.ts`, `sketchLayersSvg.ts`, `detailOpsSvg.ts`, `documentColors.ts`, `escapeHtml.ts` + testleri.
- `drawing/`: yukarıdaki belge dosyalarının import kapanışı (labelPlacement, layerDetails, patternGeometry, layerNames, productLayerGeometry, sketchLayout ve onların ihtiyacı) + testleri. `productLayerHit.ts` dokunma işidir, tablette kalır.
- `theme/windowWidth.ts`, `theme/mechanicalRows.ts`: platformsuz, çizim bunlara bağlı → `shared/drawing/`. Bunların `theme/layout.ts`'den aldığı sabit(ler) (ör. `WINDOW_BOX_ASPECT_RATIO`) `shared/drawing/` altına taşınır; `layout.ts` onları oradan yeniden export eder, tabletteki kullanım yerleri değişmez.
- `lib/`: kapanışın ihtiyacı olan saf yardımcılar (`text`, `arrays`, `numberedName`, `roomName`, …) + testleri. Kapanışın dışındakiler (ör. `logoTrim`, `logoSize`, `fileName`) tablette kalır; platformsuz olsalar da şimdi taşınmaz (YAGNI).
- `lib/id.ts` → §2.

**Tablette kalır (platforma bağlı):** `exportDocument.ts`, `documentFonts.ts`, `logoPicker.ts`, `backupFiles.ts`, `expoDb.ts`, `usePersistenceGate.ts`, `startPersistence.ts`, `applyRowOps.ts`, `diff.ts`, `persister.ts`, `migrations.ts`, store'lar, ekranlar, `theme/` geri kalanı, `remote/` geri kalanı.

**Testler:** platformsuz testler dosyasıyla gider. `persistence/testing/nodeDb` (node:sqlite) kullanan testler tablette kalır.

### 1c. Import yolu: `@shared/*`

- Tablette ve panelde `shared/` dosyalarına `@shared/...` ile erişilir (ör. `import { buildState } from '@shared/persistence/buildState'`). Tabletteki göreli import'lar buna çevrilir.
- `shared/` kendi içinde göreli yol kullanır (alias yok; böylece iki tarafın alias ayarından bağımsız).
- **Tablet:** `tsconfig.json` `paths` + `include` (`../shared`); Metro `watchFolders` `../shared`'ı görür (Expo SDK 54 tsconfig paths'i Metro'da çözer — dev doğrular, çözmüyorsa PM'e döner, babel eklentisi eklemeden önce); Jest `roots` + `moduleNameMapper`. Mevcut `babel.config.js` proje kökü yapılandırması, kök dışındaki dosyaya da uygulanır.
- **Panel:** `vite.config.ts` alias `@shared`, gerekiyorsa `server.fs.allow`; `tsconfig.app.json` `paths` + `include: ["../shared/**/*.ts"]`, `exclude` `../shared/**/*.test.ts` (testler jest tipinde, tablette koşar).
- Panelin `check-supabase-imports` betiği `shared/`'ı da tarar (`shared/` supabase import edemez).

## 2. Kimlik üretimi (`newId`)

Bugün `lib/id.ts` `expo-crypto` import ediyor ve beş domain dosyası (`window`, `product`, `layerAddons`, `layerComponents`, `layerOptions`) onu kullanıyor. Bu import panelde derlenmez.

`shared/lib/id.ts`:
- `newId()`: önce yapılandırılmış üretici, yoksa `globalThis.crypto.randomUUID` (tarayıcı, Node). İkisi de yoksa **hata fırlatır** (sessiz `undefined` yok; jest.setup.js'teki G1 bulgusunun tekrarı olmasın).
- `configureIdGenerator(fn: () => string)`: platform kendi üreticisini verir.
- Tablet: uygulama girişinde, ilk store/ekran yüklenmeden **önce** `configureIdGenerator(randomUUID)` (`expo-crypto`). `expo-crypto` tabletten kalkmaz.
- Jest: `jest.setup.js` `configureIdGenerator(require('node:crypto').randomUUID)` çağırır; `expo-crypto` taklidi tabletteki diğer kullanımlar için kalır.
- Test: yapılandırılmamış + `crypto` yokken fırlatır; yapılandırılmışken onu kullanır; ardışık iki çağrı farklıdır.

## 3. `buildState`: loadAll'ın saf yarısı

`persistence/loadAll.ts` bugün iki iş yapıyor: SQLite'tan okumak (`selectLive`) ve satırları ağaca kurmak (gruplama, `rowTo*`, yetim sayımı, varsayılan ayar). İkincisi `shared/persistence/buildState.ts`'e ayrılır:

```ts
export type LiveRows = { [T in TableName]: readonly TableRowMap[T][] };
export function buildState(rows: LiveRows): PersistedState
```

- Girdi: her tablo için **canlı** satırlar (silinmişler süzülmüş), çağıranın verdiği sırayla. `buildState` sıralamaz; bugünkü sıralama kuralları (ödemeler `paidOn`'a göre kararlı, rüstik bağları katman sırasına göre) içeride aynen kalır.
- `PersistedState` tipi de `shared/`'a gider.
- `loadAll(db)` tablette kalır: `selectLive` ile okur, `buildState`'e verir. `loadMaxOrderNumber` tablette kalır.
- **Eşdeğerlik testi:** mevcut loadAll testleri (fixture'lı, `nodeDb`) değişmeden geçer. Ek olarak tek bir test: aynı fixture'dan `loadAll(db)` çıktısı ile `buildState(elle verilen satırlar)` çıktısı `toEqual`.
- Web'in sırası (bilgi, bu turda kod yok): S2'de web `sync_pull` → `fromCloud` → `deleted = 0` süz → `sort_index` olan tablolar `sort_index`'e, diğerleri gelen sıraya (`row_version`) → `buildState`. Bu, tableti sıfırdan kurup buluttan çeken cihazın gördüğü sırayla aynıdır.

## 4. Doğrulama (dev)

1. Taşımadan **önce** `npx jest` test sayısını not et; sonra sayı aynı (yeni testler hariç, onlar ayrı sayılır), hepsi geçer.
2. `mobile/`: `npx tsc --noEmit` temiz, `npx jest` tamamı geçer.
3. `panel/`: `npm run build` (vue-tsc + vite) temiz, `npm run lint` temiz. vue-tsc `shared/`'ın tamamını panelin sıkı ayarlarıyla derler; ayrıca bir kanıt import'u **gerekmez**.
4. `mobile/`: release APK derlenir (`./gradlew assembleRelease`); Metro'nun `shared/`'ı paketlediği APK'nın açılmasıyla görülür (PM cihazda doğrular, §7).
5. `grep -rn "expo-crypto" shared/` boş; §1a koruma testi geçer.

## 5. Kapsam dışı

- Panelde ekran, rota, veri çekme (S2).
- `sync_pull`'un web'den çağrılması, şema kapısı (S2).
- Düzenleme kilidi (vault §9.10, düzenlenebilir dilimde).
- Tabletteki platforma bağlı dosyaların soyutlanması (`exportDocument`, fontlar, logo).
- `shared/`'a ayrı paket / workspace (monorepo kararı: workspaces yok).

## 6. Alt görevler (her biri ayrı commit)

- **S1a** — `newId` enjeksiyonu yerinde (`mobile/src/lib/id.ts`), tablet girişi + jest.setup. Testler.
- **S1b** — `buildState` ayırma yerinde (`mobile/src/persistence/`), eşdeğerlik testi.
- **S1c** — `shared/`'a taşıma (git mv) + `@shared` alias'ları (tablet tsconfig/Metro/Jest, panel tsconfig/Vite/lint) + koruma testi. §4'ün tamamı.

Her alt görev sonunda `tsc` + `jest` temiz; S1c sonunda panel build de.

## 7. PM doğrulaması

- Diff denetimi: taşımalar `git mv` (benzerlik %100 ya da yalnız import satırı farkı), davranış değişikliği yok.
- Emülatörde release APK, **yükseltme testi** (mevcut veriyle): aç → force-stop → aç; müşteri listesi, sipariş, ölçü ekranı (çizim + yeni pencere/katman ekleme = `newId` çalışıyor), Sipariş Özeti, PDF önizleme, senkron (gönder + çek). Hepsi önceki sürümle aynı.
- Panel: `npm run build` çıktısı yerelde açılır, mevcut sayfalar bozulmamış.
- Push: doğrulama geçince PM.
