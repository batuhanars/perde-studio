# Tablet Girişi (Faz 2, K2) — Contract

**Durum:** DEVREDİLDİ (sahibi onayı 2026-11-30; PM'in 5 ek kararı da onaylandı: firmaya bağlanma, Yeniden Dene, şerit yalnız rail'li ekranlarda, Hesap sekmesi + Parolayı Değiştir, ileri alınan saatle erken kilit kabul).
**Durum:** TASLAK — sahibi "devret" demeden dev başlamaz.
**Kaynak:** vault `perde-app-faz2-tasarim.md` §1.9 (giriş, oturum, kilit, kim neyi görür), §1.10 (kendi kaydı; **2026-11-28: elle hesap açma iptal, zorunlu yeni parola kalktı**), §6.8 (taşınabilirlik). K1: `contracts/KIMLIK_SEMASI_CONTRACT.md` §5.4 (`account_status()`). Çelişkide vault kazanır.

Tablete giriş ekranı, oturum saklama, açılışta abonelik kontrolü, yöneticiye uyarı şeridi, kilit ekranı, Ayarlar'da Hesap sekmesi. **Hepsi derleme anahtarının arkasında:** anahtar kapalıyken uygulama bugünküyle bire bir aynıdır. Pilot perdeci girişi senkronla birlikte görür (sahibi kararı 2026-11-28).

Yalnız `mobile/` altında çalışılır. `supabase/` şemasına dokunulmaz (migration yok). Dev uzak Supabase projesine bağlanmaz; yerel Supabase yığınına karşı çalışır (§9). Dev push etmez. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

---

## 1. Kapsam

**Var:**
- Derleme anahtarı `EXPO_PUBLIC_AUTH_ENABLED` (§3).
- Uzak modül `mobile/src/remote/`: Supabase istemcisi, şifreli oturum deposu, `account_status()` çağrısı (§4).
- Auth store + saf erişim hesabı (çevrimdışı saat dahil) (§5, §6).
- Kök kapı `AuthGate`: giriş ekranı · kilit ekranı · uygulama (§7).
- Yöneticiye son 7 gün uyarı şeridi (§7.4).
- Ayarlar → **Hesap** sekmesi: kişi/firma bilgisi + Parolayı Değiştir (§8).

**Yok (bilinçli):**
- **Çıkış Yap.** Senkron gelmeden çıkış yerel veriyi sahipsiz bırakır; çıkış senkronla gelir.
- **Zorunlu "Yeni parola belirle".** Elle hesap açma iptal (vault §1.9, 2026-11-28); kullanıcı parolasını kendi seçer. K1'deki `must_change_password` / `password_changed()` **çağrılmaz**, okunmaz.
- **"Parolamı unuttum".** E-postalı sıfırlama SMTP ister, web kayıt turunda gelir. Giriş ekranında alt metin de yok.
- Kayıt ekranı, ödeme, paket, fiyat, site/link (CLAUDE.md kural 6).
- Çalışan (staff) girişi ve metinleri (vault §1.9: K2 yalnız yönetici yolu).
- Senkron, veri yükleme/çekme. Yerel SQLite'a giriş yüzünden hiçbir şey yazılmaz.

## 2. Paketler — sahibi onayı 2026-11-28

`npx expo install` ile (SDK 54 uyumlu sürümü o seçer; ERESOLVE çıkarsa dur, PM'e dön):

| paket | neden |
|---|---|
| `@supabase/supabase-js` | giriş, oturum yenileme, RPC |
| `react-native-url-polyfill` | Supabase'in RN kurulum belgesi; Hermes `URL`'si eksik. Gereksiz olduğu kanıtlanırsa (dev denemesi + belge) eklenmez, raporda yazılır. |
| `expo-secure-store` | şifreleme anahtarı Android Keystore'da |
| `aes-js` (+ `@types/aes-js` dev) | oturum JSON'unu şifreler (secure-store ~2 KB sınırı) |

Rastgele bayt için **mevcut `expo-crypto`** (`getRandomBytes`) kullanılır; `react-native-get-random-values` eklenmez. Anahtar-değer deposu **mevcut `expo-sqlite/kv-store`**; AsyncStorage eklenmez. Başka paket yok.

## 3. Derleme anahtarı ve ortam

- `EXPO_PUBLIC_AUTH_ENABLED` — `'1'` ise açık, başka her değer/yokluk kapalı. Tek okuma yeri: `src/remote/config.ts` → `AUTH_ENABLED: boolean`. Başka dosya `process.env`'e bakmaz.
- `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY` (publishable/anon anahtar; gizli değil, RLS korur). Yine yalnız `config.ts` okur. Anahtar açık ama URL/KEY boşsa: uygulama açılmaz, kapı ekranında "Giriş ayarları eksik." (geliştirici hatası, sessiz geçmesin).
- Değerler `mobile/.env.local`'da (kök `.gitignore` `.env*.local`'ı zaten dışlıyor). Commit'lenen `mobile/.env.example` üç anahtarı boş/örnek değerle gösterir. Repo ileride public olabilir: gerçek URL/anahtar hiçbir commit'lenen dosyaya yazılmaz.
- **Anahtar kapalıyken garanti:** `src/remote/` hiçbir modülü **çalıştırılmaz** (import edilip bundle'a girmesi serbest, ama istemci oluşturulmaz, ağ isteği yok, secure-store/kv-store'a yazım yok). `AuthGate` doğrudan çocuklarını render eder; Ayarlar'da Hesap sekmesi görünmez. Bunu test eden birim testi zorunlu (§10).
- Play/pilot derlemeleri anahtar kapalı alınır. PM'in `assembleRelease` adımı değişmez; açık derleme için `.env.local`'da `EXPO_PUBLIC_AUTH_ENABLED=1`.

## 4. Uzak modül `src/remote/` — kural 5

**`@supabase/supabase-js` yalnız bu klasörde import edilir** (CLAUDE.md kural 5, 2026-11-28 güncel). Ekranlar ve store'lar bu modülün dışa verdiği düz fonksiyonları/tipleri kullanır, Supabase tipleri dışarı sızmaz.

```
src/remote/
  config.ts              AUTH_ENABLED, SUPABASE_URL, SUPABASE_KEY
  encryptedStorage.ts    şifreli depo (supabase auth.storage arayüzü)
  client.ts              tek createClient; AppState ile auto-refresh başlat/durdur
  auth.ts                signIn, updatePassword, onSignedOut, hasStoredSession
  accountStatus.ts       fetchAccountStatus() → AccountStatus | null
  errors.ts              Supabase/ağ hatası → RemoteError ('invalid_credentials' | 'network' | 'weak_password' | 'unknown')
```

### 4.1 `encryptedStorage`
Supabase'in belgelediği "LargeSecureStore" deseni:
- `setItem(key, value)`: 32 baytlık rastgele anahtar (`expo-crypto`) → `aes-js` CTR ile şifrele → şifreli metin (hex) `kv-store`'a, anahtar (hex) `expo-secure-store`'a.
- `getItem(key)`: ikisini oku, çöz. **Herhangi bir parça yoksa ya da çözme/JSON hata verirse `null` döner, fırlatmaz** (Google yedeğinden geri yükleme: kv-store gelir, Keystore anahtarı gelmez → kullanıcı yeniden giriş yapar, uygulama çökmez).
- `removeItem(key)`: ikisini de siler.
- secure-store anahtar adları yalnız `[A-Za-z0-9._-]`: Supabase'in anahtar adı buna uymazsa güvenli bir dönüşümle (ör. hex) ad üret; dönüşüm testli.
- Bu depo **yerel `perde.db`'den ayrıdır.** Yedekleme (`src/domain/backup.ts`, `src/persistence/backup*.ts`) oturumu ve auth önbelleğini **içermez**; dev bunu kodu okuyarak doğrular, raporda yazar.

### 4.2 `client.ts`
`createClient(URL, KEY, { auth: { storage: encryptedStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } })`. İstemci tembel oluşturulur (ilk çağrıda), anahtar kapalıyken hiç oluşmaz. AppState `active` → `startAutoRefresh()`, diğerleri → `stopAutoRefresh()` (Supabase RN belgesi).

### 4.3 `accountStatus.ts`
`rpc('account_status')` → tek satır ya da boş. Dönüş tipi uygulamanın kendi tipi:
```ts
interface AccountStatus {
  memberId: string; fullName: string; role: 'owner' | 'staff'; active: boolean;
  companyId: string; companyName: string;
  subscriptionEndsOn: string;   // 'YYYY-MM-DD', son kullanım günü, dahil
  serverNow: string;            // ISO timestamptz
}
```
`must_change_password` alanı dönüşte olsa da tipe alınmaz. Satır yoksa `null`.

## 5. Auth önbelleği ve store

### 5.1 Önbellek (kv-store, şifresiz; gizli bilgi yok)
- `perde.auth.status` — son başarılı `AccountStatus` + `deviceNowAtFetch` (ms).
- `perde.auth.clockHighWater` — görülen en büyük cihaz saati (ms). Her açılış/öne gelişte `max(eski, Date.now())` yazılır.
- `perde.auth.boundCompanyId` — tablete ilk girişte bağlanan firma. **Hiç silinmez** (çıkış yok; senkron contract'ı devralır).

### 5.2 `src/store/authStore.ts` (Zustand)
Durum: `phase: 'checking' | 'signedOut' | 'ready' | 'configError'`, `status: AccountStatus | null`, `access: AccessResult | null` (§6). Eylemler: `bootstrap()`, `refresh()` (açılış ve öne geliş), `signIn(email, password)`, `changePassword(next)`. Ekranlar yalnız bu store'u kullanır.

**`bootstrap()` / `refresh()` akışı:**
1. `clockHighWater` güncelle.
2. Kayıtlı oturum yok → `signedOut`.
3. Oturum var → `fetchAccountStatus()` dene.
   - Başarılı → önbelleğe yaz, `access` hesapla, `ready`.
   - Ağ hatası → önbellekteki `status` ile `access` hesapla (§6), `ready`. **Önbellek de yoksa** (ilk girişten sonra hiç başarılı çağrı olmamış, pratikte olmaz) → `signedOut`.
   - Sunucu oturumu reddetti (Supabase `SIGNED_OUT` olayı: geçersiz/iptal edilmiş yenileme anahtarı) → `perde.auth.status` silinir, `signedOut`. **Yalnız bu durumda** kullanıcı dışarı düşer; internet yokluğu, süresi dolmuş erişim anahtarı ya da zaman aşımı oturumu düşürmez (vault §1.9).
4. `refresh()` yalnız açılışta ve AppState `background/inactive → active` geçişinde çağrılır, zamanlayıcıyla değil (kilit oturum ortasında değil, vault §1.9 kural 1).

**`signIn()`:** `signInWithPassword` → `fetchAccountStatus()`.
- Satır yok (`null`, firmaya bağlı olmayan auth kullanıcısı) → oturumu kapat, hata "Bu hesap bir firmaya bağlı değil."
- `boundCompanyId` var ve farklı → oturumu kapat, hata "Bu tablet başka bir firmanın hesabına bağlı." (yerel veri karışmasın).
- `boundCompanyId` yok → yaz. Sonra önbellek + `access`, `ready`.

## 6. Erişim hesabı — saf fonksiyon, `src/domain/accountAccess.ts`

```ts
type AccessResult =
  | { kind: 'open' }
  | { kind: 'warning'; daysLeft: number }   // yalnız owner, 0..6
  | { kind: 'locked'; reason: 'subscription' | 'inactive' };

function estimateServerNow(input: {
  serverNowAtFetch: number; deviceNowAtFetch: number; deviceNow: number; clockHighWater: number;
}): number
function evaluateAccess(status: AccountStatus, estimatedServerNow: number): AccessResult
function daysLeft(subscriptionEndsOn: string, estimatedServerNow: number): number
```

**Saat (vault §1.9: cihaz saatine güvenilmez):**
- `elapsed = max(0, max(deviceNow, clockHighWater) - deviceNowAtFetch)`; `estimated = serverNowAtFetch + elapsed`.
- Cihaz saati geri alınırsa `clockHighWater` sayesinde tahmin geriye gitmez (en çok durur). İleri alınırsa kilit erken gelir; kabul (zararı kullanıcıya, açığı yok).
- Çevrimiçi başarılı çağrıda `deviceNowAtFetch = Date.now()`, `serverNowAtFetch = serverNow` → tahmin sunucu saatidir.

**Gün ve saat dilimi:** abonelik günü İstanbul takvimine göre (K1 `company_writable` ile aynı). İstanbul 2016'dan beri sabit UTC+3; **sabit +03:00 ofsetiyle** hesaplanır, `Intl` saat dilimi veritabanına güvenilmez (Hermes). Varsayım koda yorum olarak yazılır.
- `today = İstanbul tarihi(estimated)`; `daysLeft = subscriptionEndsOn − today` (gün).
- `active = false` → `locked/inactive`.
- `daysLeft < 0` → `locked/subscription` (bitiş günü dahil kullanılır; ertesi gün 00:00 İstanbul'da kilit).
- `0 ≤ daysLeft ≤ 6` ve `role = 'owner'` → `warning`.
- Aksi `open`. (staff'ta uyarı yok, vault §1.9.)

## 7. Ekranlar

Görsel dil mevcut bileşenlerden: `AppText` varyantları, mevcut form kutusu/düğme desenleri (`FormModal`, `ShopInfoFormBox`). **Yeni tasarım turu yok** (kural 8), yeni renk/ölçü uydurulmaz; ölçüler `theme/layout.ts` oranlarıyla (kural 7), dar ekranda bozulmaz. Kullanıcı metinleri Türkçe, aşağıdaki gibi **harfiyen**.

### 7.1 `AuthGate` — `src/screens/auth/AuthGate.tsx`
Kök `_layout.tsx`'te kalıcılık kapısı `ready` olduktan sonra, `<Stack>`'i sarar:
- `AUTH_ENABLED = false` → çocukları olduğu gibi döner (bugünkü davranış).
- `checking` → boş zemin (bugünkü yükleme zemini gibi).
- `configError` → "Giriş ayarları eksik."
- `signedOut` → `LoginScreen`.
- `ready` + `locked` → `LockScreen`.
- `ready` + `open`/`warning` → çocuklar.
Bildirim kancaları (`useReminderSync/Tap`) bugünkü gibi kalıcılık kapısına bağlı kalır; giriş yüzünden değişmez.

### 7.2 Giriş — `src/screens/auth/LoginScreen.tsx`
- Başlık **"Giriş Yap"**; alanlar **"E-posta"** (e-posta klavyesi, otomatik büyük harf kapalı, `autoComplete="email"`), **"Parola"** (gizli); düğme **"Giriş Yap"**. Marka (mevcut logo/ad bileşeni varsa o) üstte.
- Alt metin, kayıt bağlantısı, "Parolamı unuttum" **yok**.
- E-posta `trim()`lenir. İki alan doluysa düğme etkin; istek sürerken pasif + yükleniyor göstergesi, çift dokunma ikinci istek atmaz.
- Hata metinleri (alanların altında tek satır):
  - `invalid_credentials` → "E-posta ya da parola hatalı."
  - `network` → "İnternet bağlantısı yok. İlk giriş için internet gerekir."
  - firma yok / başka firma → §5.2 metinleri
  - diğer → "Giriş yapılamadı. Tekrar deneyin."
- Klavye alanları örtmez (mevcut `useKeyboardReveal` deseni).

### 7.3 Kilit — `src/screens/auth/LockScreen.tsx`
- Tek metin (owner, iki sebepte de): **"Hesabınız aktif değil. Sistem yöneticinizle görüşün."** (kural 6; link, numara, site, fiyat yok.)
- Tek düğme **"Yeniden Dene"** → `refresh()`; istek sürerken pasif. Ödeme onaylanınca kullanıcı uygulamayı kapatıp açmak zorunda kalmasın.
- Kilitte uygulama verisine erişim yok; veri silinmez (vault §1.9 kural 3).

### 7.4 Uyarı şeridi — `src/screens/shell/SubscriptionStrip.tsx`
- Yalnız `access.kind === 'warning'`. `AppShell`'in içerik alanının üstünde, tam genişlik ince şerit; rail'li ekranların hepsinde (Müşteriler, Katalog, Arşiv, Ayarlar). Ölçü ekranı, Sipariş Özeti, Sözleşme ekranlarında **yok** (çalışma alanı daralmasın).
- Metin: `daysLeft = 0` → **"Aboneliğiniz bugün bitiyor. Sistem yöneticinizle görüşün."**; `1..6` → **"Aboneliğiniz {n} gün sonra bitiyor. Sistem yöneticinizle görüşün."** Metin üretimi saf fonksiyon, testli.
- Kapatma düğmesi yok; kehribar/uyarı tonu mevcut renk token'larından (yeni renk yok).

## 8. Ayarlar → Hesap sekmesi

- `SETTINGS_TABS`'e `{ id: 'account', label: 'Hesap' }` en sona; **yalnız `AUTH_ENABLED`** iken listede. `resolveSettingsTab` anahtar kapalıyken `account`'u tanımaz (varsayılana düşer). Testli.
- İçerik: ad soyad, e-posta, firma adı (salt okunur; `authStore.status` + oturumdaki e-posta).
- **"Parolayı Değiştir"** → mevcut form kutusu deseninde: "Yeni Parola", "Yeni Parola (Tekrar)", düğme "Kaydet".
  - İki alan boş değil ve eşit değilse: "Parolalar aynı değil." (istek atılmaz)
  - `weak_password` → "Parola çok kısa ya da zayıf."
  - `network` → "İnternet bağlantısı yok."
  - başarı → kutu kapanır, "Parolanız değiştirildi." (mevcut bildirim/onay deseniyle)
  - Uzunluk kuralı uygulamada **uydurulmaz**; sunucu (Supabase Auth ayarı) karar verir.
- Çıkış Yap düğmesi **yok** (§1).

## 9. Yerel geliştirme ortamı

- Dev `supabase start` ile K1 şemalı yerel yığını kullanır. `.env.local`: `EXPO_PUBLIC_SUPABASE_URL=http://10.0.2.2:54321` (Android emülatöründen ana makine), yerel anon anahtar.
- Yerel deneme hesabı: yerel Studio → Add user (Auto Confirm) + `supabase/admin/create_account.sql` (geliştirme amaçlı; müşteri yolu değil). Biten abonelik ve pasif üye denemesi için yerel SQL ile `subscription_ends_on` / `active` değiştirilir.
- Yerel anahtarlar ve parolalar commit'lenmez.

## 10. Testler (jest) — hepsi zorunlu

1. `estimateServerNow`: normal geçen süre; cihaz saati geri alınınca tahmin geriye gitmez (high-water); `deviceNow < deviceNowAtFetch` → `elapsed = 0`'dan küçük olmaz.
2. `daysLeft` / `evaluateAccess`: İstanbul gün sınırı — bitiş günü 23:59 (+03) açık, ertesi gün 00:00 kilit; UTC'de gün değişmeden İstanbul'da değiştiği saat (21:00Z) doğru; `0..6` owner → warning, `7` → open; staff'ta uyarı yok; `active = false` → `locked/inactive` (tarih ileride olsa bile).
3. Şerit metni: 0 → "bugün", 1 ve 6 → "{n} gün sonra".
4. `encryptedStorage` (secure-store ve kv-store mock'lu): yaz/oku gidiş-dönüş; anahtar parçası eksik → `null`; bozuk şifreli metin → `null`, fırlatmaz; `removeItem` iki parçayı da siler; secure-store anahtar adı dönüşümü yalnız izinli karakter üretir.
5. `errors.ts`: bilinen Supabase hata kodları ve `fetch` ağ hatası doğru `RemoteError`'a düşer; bilinmeyen → `unknown`.
6. `authStore` (remote modülü mock'lu): ağ hatasında önbellekle `ready` (oturum düşmez); `SIGNED_OUT` olayında `signedOut` + `status` önbelleği silinir, `boundCompanyId` kalır; firmasız hesap ve başka firma girişleri reddedilir, oturum kapatılır; ilk girişte `boundCompanyId` yazılır.
7. **Anahtar kapalı:** `AUTH_ENABLED = false` iken `bootstrap()` istemci oluşturmaz, remote fonksiyonlarından hiçbiri çağrılmaz, depolara yazım olmaz; `SETTINGS_TABS` görünür listesinde `account` yok.
8. Koruma testi: `src/` altında `@supabase/supabase-js` import eden dosyalar yalnız `src/remote/` içinde (dosya taraması; kural 5 ileride sessizce kırılmasın).
9. Mevcut testlerin tamamı geçer.

## 11. Alt görevler ve commit

Önek `Kimlik K2: …`. Satır sonlarını koru.

- **K2a** paketler + `.env.example` + `src/remote/` + `accountAccess.ts` + `authStore` + testler 1, 2, 4–8. Ekran yok.
- **K2b** `AuthGate` + `LoginScreen` + `LockScreen` + `SubscriptionStrip` + test 3; kök layout bağlantısı.
- **K2c** Hesap sekmesi + Parolayı Değiştir.

Her alt görev sonunda `npx tsc --noEmit` temiz, `npx jest` tamamı geçer, commit. Dev push etmez, emülatöre release kurmaz (dev derlemesinde yerel yığına karşı kendi denemesi serbest).

## 12. PM doğrulaması (release APK, emülatörde, ölçülerek)

**Anahtar kapalı derleme:** 1.0.17 verisinin üstüne kurulum; açılış, müşteri listesi, Ayarlar sekmeleri bugünküyle aynı; Hesap sekmesi yok; ağ isteği yok (logcat/ağ izinde Supabase alanı görünmez).

**Anahtar açık derleme, uzak projeye karşı, PM'in deneme hesabıyla** (sahibi yerel `.env.local`'a URL/anahtarı yazar):
1. İlk açılış → Giriş Yap. Yanlış parola → metin; uçak modunda → internet metni.
2. Doğru giriş → uygulama, veri yerinde.
3. Uygulamayı öldür, uçak modunda aç → giriş istemez, uygulama açılır.
4. Bitişi SQL ile +3 güne çek → öne getir → şerit "3 gün sonra"; ölçü ekranında şerit yok.
5. Bitişi dünkü güne çek → öne getir → kilit. SQL ile ileri al → "Yeniden Dene" → açılır.
6. Kilitten sonra veri yerinde (müşteri sayısı aynı).
7. Uçak modunda cihaz saatini bitişten sonraya al → açılışta kilit. Saati bugüne geri al, uygulamayı öldür, aç → yine kilit (high-water; saati geri almak kilidi açmaz).
8. Hesap → Parolayı Değiştir: eşleşmeyen → metin; geçerli → değişti; uygulamayı öldür, yeni parola gerektirmeden açılır (oturum korunur).
9. `adb shell run-as com.perdestudio.app` ile kv-store dosyasına bakılır: oturum satırında düz e-posta ya da anahtar (`eyJ…`) görünmez.

Push, bunlar geçtikten sonra PM'de.

## 13. Taşınabilirlik (§6.8)
Supabase'e özgü her şey `src/remote/` içinde: istemci, oturum olayları, hata kodları. Kendi backend'e geçişte değişen tek klasör o olmalı; `authStore`, `accountAccess`, ekranlar Supabase bilmez.

## 14. Rapor
Commit hash'leri; eklenen paket sürümleri (url-polyfill gerekli mi, kanıtı); oluşan dosyalar; test sayısı; yedeklemenin oturumu içermediğinin kanıtı (dosya/satır); Supabase'in ağ hatasında oturumu silmediğinin nasıl doğrulandığı (kaynak satırı ya da deneme); contract'tan sapma ve gerekçesi; contract dışı gözlem.
