# Cihaz Bilgisi: tablet sürüm + model gönderir, yönetici panelinde görünür — Contract

**Tarih:** 2026-12-19 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-19, PM doğrulaması: uzakta migration, emülatörde açılış/yeniden açılış/internetsiz/öne geliş, panelde Cihazlar kartı). DEVREDİLDİ (2026-12-19, sahibi: "Tamam devret").
**Kaynak:** sahibi 2026-12-18 "cihaz bilgisi turunu da ekle sıraya"; 2026-12-19 beyin fırtınası kararları (§1).
**Tetik:** perdecinin tablette hangi sürümü kullandığını öğrenemedik; bulutta sürüm ya da cihaz bilgisi yok (`client_id` yalnız düzenleme tutuşunda kayıtlı).

Dev push etmez, uzağa uygulamaz (`supabase db push` PM'in işi). Kod İngilizce, arayüz Türkçe. Contract dışı bir şey gerekirse durur, PM'e döner.

---

## 0. Amaç ve sınır

Tablet, uygulama açıldığında (oturum varsa) ve giriş yapılınca buluta **bir kez** şunları bildirir: uygulama sürümü + versionCode, Android sürümü, cihaz üreticisi + modeli, tabletin `client_id`'si. Sunucu bunu kişi + cihaz başına tek satırda tutar ("ilk görülme", "son görülme"). Yönetici panelinde firma detayında **Cihazlar** kartı bunu listeler.

**Kapsam dışı:**
- Firma sahibinin kendi panelinde cihaz listesi (yalnız sistem yöneticisi görür).
- Eski sürüm uyarısı, zorla güncelleme, sürüme göre renklendirme (sürüm kapısı ayrı mekanizma: `app.min_client_schema()`).
- Her senkron/push'ta bildirim (sahibi kararı: yalnız açılışta).
- Cihaz silme / adlandırma.

## 1. Kararlar (sahibi onaylı, 2026-12-19)

1. **Ne zaman:** uygulama açılışında geçerli oturum varsa bir kez + başarılı girişten hemen sonra bir kez. Aynı süreçte ikinci kez gönderilmez. Değer değişmediyse sunucu yalnız `last_seen_at`'i günceller.
2. **Ne:** uygulama sürümü (`1.0.21`), versionCode (`22`), Android sürümü (`14`, API düzeyiyle), üretici + model (`samsung SM-X210`), `client_id`. Başka hiçbir şey (IMEI, seri no, reklam kimliği, konum, IP saklama) toplanmaz.
3. **Yeni paket yok (PM kararı):** sürüm `mobile/app.json` içinden (`expo.version`, `expo.android.versionCode`) JSON import ile okunur, bundle APK ile birlikte derlendiği için doğrudur. Android sürümü ve model React Native çekirdeğindeki `Platform.Version` + `Platform.constants` (`Release`, `Manufacturer`, `Model`) ile. `expo-application` / `expo-device` eklenmez. JSON import derlenmiyorsa ya da `Platform.constants` alanları gelmiyorsa **dur, PM'e dön** (paket kararı sahibine sorulur).
4. **Senkron yüküne girmez:** ayrı RPC. Senkron, sürüm kapısı ve `sync_push` değişmez. Sürüm kapısı yükselmez.
5. **Sessiz ve hatasız:** bildirim başarısızsa (internet yok, sunucu hatası) kullanıcıya hiçbir şey gösterilmez, kuyruğa alınmaz, sonraki açılışta yeniden denenir. Açılışı ve girişi **bekletmez** (await edilmez, ekran akışını engellemez).
6. **Bulut şeması ekleyerek değişir** (CLAUDE.md kuralı): yeni tablo + yeni fonksiyonlar; mevcut hiçbir şey değişmez. Eski tabletler bildirim göndermez, panelde görünmezler (boş durum metni bunu söyler).
7. **Gizlilik metni** güncellenir (§5): sürüm + model + uygulamaya özel rastgele cihaz kimliği, amacı ve saklama süresi.

## 2. Sunucu (`supabase/migrations/20261219000000_client_devices.sql`)

### 2a. Tablo `public.client_devices`
- `member_id uuid not null references public.members (id) on delete cascade`
- `company_id uuid not null references public.companies (id) on delete cascade`
- `client_id uuid not null`
- `app_version text not null` (en fazla 32 karakter, `check`)
- `app_build int not null` (`check (app_build > 0)`)
- `os_version text not null` (en fazla 32)
- `device_model text not null` (en fazla 64)
- `first_seen_at timestamptz not null default now()`, `last_seen_at timestamptz not null default now()`
- `primary key (member_id, client_id)` (aynı tablette iki kişi = iki satır)
- `index` on `company_id`
- RLS **açık**, doğrudan politika **yok** (okuma/yazma yalnız aşağıdaki fonksiyonlarla). `anon` ve `authenticated`'a tablo yetkisi verilmez.

### 2b. `public.report_client_device(p_client_id uuid, p_app_version text, p_app_build int, p_os_version text, p_device_model text) returns void`
- `security definer`, `set search_path = ''`, yalnız `authenticated` çalıştırır.
- Üye `auth.uid()`'den ve mevcut kimlik şemasının "aktif üye" kuralından bulunur (diğer RPC'lerin kullandığı yardımcı neyse o; yeni kural yazılmaz). Üye yoksa / pasifse: hata kodu mevcut desenle (PY403 benzeri), hiçbir şey yazılmaz.
- **Abonelik durumundan bağımsız:** salt okunur hesap da bildirir (yazma kapısı iş verisi içindir, bu teknik kayıt).
- Girdi doğrulaması: `null` ya da boş alan, uzunluk aşımı, `app_build <= 0` → hata, yazılmaz.
- `insert … on conflict (member_id, client_id) do update` set: dört değer alanı + `last_seen_at = now()`; `first_seen_at` korunur. `company_id` üyenin firmasından.

### 2c. `public.admin_company_devices(p_company uuid)`
- İlk satırda `app.is_system_admin()`, değilse mevcut yönetici RPC'leri gibi PY403.
- Döner: `member_id`, üye adı soyadı (members/profil tablosu neredeyse oradan), `client_id`, `app_version`, `app_build`, `os_version`, `device_model`, `first_seen_at`, `last_seen_at`; `last_seen_at desc` sıralı.

### 2d. Silme
- Firma ya da üye satırı silinince cascade ile gider. Dev, `20261208000000_account_deletion.sql` + `20261209000000_auto_deletion.sql` akışını okuyup hesap silme / otomatik silme sonunda `client_devices` satırı kalmadığını doğrular; soft delete adımında (kişisel veri temizliği) da bu tablo temizlenmeliyse aynı fonksiyona `delete` eklenir, ayrı yol yazılmaz.

### 2e. pgTAP (`supabase/tests/`)
- Üye kendi bildirimini yazar; ikinci çağrı `last_seen_at`'i ilerletir, `first_seen_at` sabit, satır sayısı 1.
- Aynı `client_id`, başka üye → ayrı satır.
- Geçersiz girdi (boş, uzun, `app_build = 0`, `client_id null`) reddedilir.
- `authenticated` tabloyu doğrudan okuyamaz/yazamaz.
- Yönetici olmayan `admin_company_devices` → PY403; yönetici başka firmanın listesini görür.
- Firma silinince satır gider.

## 3. Tablet (`mobile/src/remote/`)

- **`deviceInfo.ts`** (saf + test edilebilir): `collectDeviceInfo()` → `{ appVersion, appBuild, osVersion, deviceModel }`.
  - `appVersion` / `appBuild`: `app.json`'dan.
  - `osVersion`: `` `${Platform.constants.Release} (API ${Platform.Version})` ``; alan yoksa `String(Platform.Version)`.
  - `deviceModel`: `` `${Manufacturer} ${Model}` `` (boşlar atılır, kırpılır, 64 karaktere kesilir); ikisi de yoksa `'unknown'`.
- **`reportDevice.ts`**: `reportDeviceOnce()` → süreç içinde bir kez (modül düzeyi bayrak) `report_client_device` RPC'sini `getClientId()` ile çağırır; hata yutulur ama **sessizce kaybolmaz**: mevcut `remote/errors.ts` sınıflandırmasıyla geliştirici günlüğüne (`__DEV__` koşullu) düşer, kullanıcıya gösterilmez. Yalnız `remote/` modülü `supabase-js`'e dokunur (kural 5).
- **Tetik:** açılışta oturum geri yüklenip geçerli olduğu an + başarılı giriş sonrası. Yeri `authStore` / `remote/auth.ts`'te oturumun kesinleştiği nokta (dev mevcut akışı okuyup tek bir yere bağlar; ekranlara dokunmaz). Çağrı `void` ile başlatılır, beklenmez.
- **Çıkış Yap** bayrağı sıfırlar (sonraki girişte yeniden bildirir).
- **Testler (jest):** `collectDeviceInfo` (alanlar var / eksik / uzun model), `reportDeviceOnce` ikinci çağrıda RPC'yi çağırmaz, hata fırlatmaz, çıkıştan sonra yeniden çağırır; `supabaseImportGuard` testi geçmeye devam eder.

## 4. Panel (yönetici)

- `panel/src/views/admin/companies/components/AdminCompanyDevices.vue` → `AdminCompanyView.vue`'da mevcut kartların düzeninde yeni kart **"Cihazlar"**.
- Tablo sütunları: **Kullanıcı** · **Cihaz** (model) · **Android** · **Uygulama** (`1.0.21 (22)`) · **Son görülme** (tarih + saat, Türkçe biçim; panelde var olan tarih biçimleyicisi).
- Boş durum: "Bu firmadan henüz cihaz bilgisi gelmedi. 1.0.21'den eski tablet sürümleri bilgi göndermez."
- Yükleniyor ve hata durumları mevcut yönetici kartlarındaki desenle.
- Mock katmanında örnek veri (iki kişi, biri iki cihazlı) ve boş firma.
- Yeni tasarım yok; mevcut shadcn tablo bileşeni.

## 5. Gizlilik metni (`contracts/landing/gizlilik-politikasi.md` + `kvkk-aydinlatma.md`, ardından `landing/app/generated/legal.json` üretimi)

- §2'ye "Teknik kayıtlar" altında cümle: **"Tablet uygulaması açıldığında: uygulama sürümü, Android sürümü, cihazın markası ve modeli ile uygulamaya özel rastgele bir cihaz kimliği. Bu kimlik cihazın seri numarası ya da reklam kimliği değildir."**
- §3 amaç: "hangi uygulama sürümünün kullanıldığını görmek, destek vermek ve güncelleme kararları" (meşru menfaat, 5/2(f); mevcut teknik kayıt maddesine eklenir).
- §6 saklama: "Cihaz bilgileri hesap açık olduğu sürece saklanır, hesap silinince silinir." (Teknik kayıtların "kısa süre" kuralı bu kayıt için geçerli değil; ayrı cümle şart.)
- "Son güncelleme" tarihi güncellenir.
- **Onay sürümüne dokunulmaz:** metin sürümünü değiştirmek mevcut kullanıcılardan yeniden onay istetiyorsa (consents / kayıt akışı) **dur, PM'e dön**.
- Landing yayını tablet sürümünden **önce** (metin, veri toplanmadan yayında olmalı).

## 6. Testler / doğrulama (dev)
1. Mobile `npx tsc --noEmit` + `npx jest` tamamı.
2. Panel `npm run build` + `npm run lint`; mock modda kart dolu ve boş.
3. `supabase test db` (yerel) pgTAP yeşil.
4. Landing derlenir, gizlilik ve KVKK sayfasında yeni cümleler görünür.

## 7. Alt görevler (ayrı commit)
- **CB1** sunucu migration + pgTAP.
- **CB2** tablet `deviceInfo` + `reportDevice` + tetik + testler.
- **CB3** panel Cihazlar kartı + mock.
- **CB4** gizlilik + KVKK metni.

## 8. PM doğrulaması
1. Migration'ı uzağa uygula (`db push --remote`); pgTAP uzakta değil, yerelde geçmiş olmalı.
2. Landing'i yayınla, metni canlıda oku.
3. Emülatörde release APK: aç → panelde (yönetici hesabıyla) firma detayında satır görünür, sürüm `1.0.21 (22)`, model emülatörün modeli. Uygulamayı kapat-aç → `last_seen_at` ilerler, satır sayısı aynı. Çıkış + giriş → satır aynı, zaman ilerler. İnternetsiz aç → hata yok, açılış süresi değişmedi.
4. Regresyon: senkron (push/pull) birer kez, D1 tutuşu birer kez.
5. Sonra push. Tablet kodu değiştiği için bu tur, D2b + D3a ile birlikte **AAB 1.0.21 / kod 22**'ye girer.

## 9. Sahibine düşenler (kod dışı)
- **Play Console → Veri güvenliği formu** güncellenir (cihaz kimliği + uygulama bilgisi toplanıyor; şifreli aktarım; silinebilir). PM, AAB yüklemesinden önce cevap taslağını hazırlar.
