# Web Panel W4c: Ücretsiz Paket → 30 Günlük Deneme — Contract

**Tarih:** 2026-12-06 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (2026-12-06, sahibi: "devret").
**Kaynak:**
- vault `perde-app-faz2-tasarim.md` §9.7. §9.5'teki ücretsiz paket ve sipariş sınırı maddelerinin yerine geçer.
- `contracts/PANEL_W3_CONTRACT.md`, `contracts/PANEL_W4_CONTRACT.md`.
- Migration'lar `20261205000000_signup_plans.sql`, `20261206000000_billing_admin.sql`.
- Bulut şeması kuralı: **yalnız ekleme.** Sütun silinmez, adı değişmez. `account_status()` ve `app.company_writable()`'a dokunulmaz, eski tabletler okuyor.

Dev push etmez, uzağa uygulamaz. Contract dışı gerekirse dur, PM'e dön.

---

## 1. Kurallar
1. Kayıtla (`complete_signup`) firma **deneme** ile açılır. Bitiş tarihi kayıt günü dahil 30 gün sürer: `bitiş = bugün(İstanbul) + trial.duration_days − 1`. Aynı işlemde `subscription_changes` tablosuna `kind = 'trial'` satırı yazılır (`days` = süre, not = "Kayıt denemesi").
2. Deneme firma başına bir kez verilir. Kayıt dışında kendiliğinden deneme başlamaz. Yönetici "Deneme Ver" istisna olarak aynen kalır.
3. **Durumlar** (İstanbul tarihi, `e` = `subscription_ends_on`):
   - **active:** bugün ≤ e.
   - **grace:** e < bugün ≤ e + 7. Tam kullanım sürer, sunucu zaten yazmayı kabul ediyor.
   - **read_only:** bugün > e + 7.
4. **Sipariş sınırı kalkar.** `orders_created` sayılmaya devam eder (rapor için), sınır olarak kullanılmaz.

## 2. Sunucu (tek yeni migration, yalnız ekleme)
1. `plans.code` denetimine `trial` eklenir. Kısıt yeniden kurulurken eski değerler korunur.
   - Yeni satır: `trial`, ad **Deneme**, fiyat 0, `duration_days` 30, `order_limit` null, `sort` 1.
   - Özellikler: "30 gün ücretsiz", "Tablet ve web panel", "Bütün özellikler açık".
   - `free` satırı **silinmez**, `active = false` yapılır.
2. `complete_signup()`: §1.1'e göre. Dışarıdan görünen imza ve hata kodları aynı kalır. Süre `plans` tablosundaki `trial` satırından okunur. Satır pasifse ya da yoksa 30 gün varsayılır.
3. `account_usage()`: dönüş sütunlarına `status text` (`active` | `grace` | `read_only`) ve `read_only_from date` (= e + 8) **eklenir**. Mevcut sütunlar kalır.
   - `order_limit` her zaman null döner.
   - `plan_code`: aktif ya da grace iken W4 kuralı geçerli (son değişiklik `payment` ise o paket, `trial` ise `trial`, kayıt yoksa `paid`). read_only iken `expired` döner.
   - Dönüş tipi değiştiği için fonksiyon düşürülüp yeniden kurulur. İzinler aynen geri verilir. Çağıran yalnız panel.
4. `admin_update_plan`: `order_limit` artık hiçbir planda kabul edilmez, null'a zorlanır. `trial` için süre 1–90 gün, fiyat 0 olmalı.
5. `admin_companies` / `admin_company`: paket durumuna Deneme, Tolerans ve Salt okunur değerleri eklenir.
6. `due_reminders()` ve e-posta metinleri (§4) deneme ile ücretli aboneliği ayırt eder. Ölçüt: son `subscription_changes.kind`. `expired` e-postasının şartı aynı kalır (kayıt denemesi artık değişiklik satırı yazdığı için deneme firmalarına da gider).
7. Testler: kayıtta bitiş ve `trial` satırı; üç durum sınırları (e, e+7, e+8); `plan_code` değerleri; pasif `free`; `admin_update_plan`'da `order_limit` reddi ve trial süre sınırı; deneme firması için `due_reminders`. Mevcut W3 ve W4 testleri yeni davranışa göre güncellenir.

## 3. Panel
1. **Paketler:**
   - Üç kart: Deneme, Aylık, Yıllık.
   - Deneme kartı:
     - Rozet "Mevcut paketiniz" (yalnız deneme sürerken).
     - Altta "Deneme süreniz: {tarih}'e kadar ({n} gün kaldı)".
     - Düğme yok.
     - Deneme bittiyse kart soluk görünür, "Deneme süreniz doldu" yazar.
   - Deneme sürerken ücretli kartların altında: "Şimdi alırsanız kalan deneme süreniz korunur."
   - `?welcome=1` şeridi: "Hesabınız hazır. 30 günlük deneme süreniz başladı; bütün özellikler açık." **2026-12-25 (sahibi onayı):** yerine `WelcomeSteps` kartı (tablete kur, giriş yap, ilk müşteri; bilgisayar ve iPad notu). Aynı kart ana sayfada firmanın ilk müşterisi eklenene kadar görünür.
2. **Ana sayfa kartı:** "Ücretsiz paket: n / limit" kartı kalkar. Yerine:
   - **active, deneme:** `info` kartı: "Deneme süreniz: {n} gün kaldı ({tarih})." Yanında Paketler bağlantısı.
   - **active, ücretli:** mevcut abonelik kartı. 7 gün şeridi W4'teki gibi, deneme için de çalışır.
   - **grace:** `warning` şerit: "Süreniz {tarih} tarihinde doldu. {read_only_from} tarihinde hesabınız salt okunur olacak; verileriniz silinmez." Yanında Paketler bağlantısı.
   - **read_only:** `danger` şerit: "Hesabınız salt okunur. Verilerinizi görebilir ve PDF alabilirsiniz; yeni kayıt için paket seçin." Yanında Paketler bağlantısı.
3. **Yönetici → Ayarlar → Paketler:**
   - Sipariş sınırı alanı kalkar.
   - Deneme satırında süre (1–90) düzenlenir. Fiyat alanı gösterilmez.
   - Pasif `free` satırı listede soluk görünür, düzenlenemez.
4. Yönetici Firmalar listesi ve detayı: durum rozetleri Deneme, Aylık, Yıllık, Süresiz, Tolerans, Salt okunur.
5. Mock'lar dört durumu (deneme active, ücretli active, grace, read_only) kapsar.

## 4. E-posta metinleri (PM metni, dev aynen kullanır)
- **expiry_7d, deneme:** konu `Perde Studio deneme süreniz {tarih} tarihinde bitiyor`.
  > **Deneme süreniz yakında bitiyor**
  >
  > {firma adı} için Perde Studio deneme süreniz {tarih} tarihinde bitiyor. Kesintisiz kullanım için panelden paket seçebilirsiniz; şimdi alırsanız kalan deneme günleriniz korunur.
  >
  > [Paketleri Gör]
- **expiry_7d, ücretli:** W4 metni, son cümle değişir: "Süre biterse 7 gün sonra hesabınız salt okunur olur; verileriniz silinmez."
- **expired** (her ikisi, başlıkta "deneme süreniz" / "aboneliğiniz"): konu `Perde Studio {deneme süreniz|aboneliğiniz} sona erdi`.
  > **{Deneme süreniz|Aboneliğiniz} sona erdi**
  >
  > {firma adı} için Perde Studio {deneme süreniz|aboneliğiniz} {tarih} tarihinde sona erdi. {salt okunur tarihi} tarihine kadar uygulamayı kullanmaya devam edebilirsiniz; sonra hesabınız salt okunur olur. Verileriniz silinmez, paket seçtiğinizde kaldığınız yerden devam edersiniz.
  >
  > [Paketleri Gör]

## 5. Doğrulama (dev)
1. Build, lint, `test db` temiz. Migration `db reset` ile sıfırdan uygulanır.
2. Mock: dört durum × Ana sayfa + Paketler, 360 ve 1440.
3. Yerel uçtan uca:
   - Yeni kayıt → bitiş bugün + 29, `trial` satırı yazıldı, Ana sayfada "30 gün kaldı", Paketler'de Deneme mevcut.
   - Bitiş elle dün yapılır → grace şeridi. Bitiş 8 gün önce yapılır → read_only şeridi.
   - Deneme sırasında Aylık bildirimi ve onay → bitiş = deneme bitişi + 30.
   - Yönetici deneme süresini 14 yapar → yeni kayıtta bitiş bugün + 13.
4. `notify.mjs` kuru çalışma: deneme firması için `expiry_7d` deneme metniyle gider. Ücretli firma için ücretli metniyle gider.

## 6. Kapsam dışı
- **Tablette salt okunur mod ve grace (W5).** O güne kadar tablet 1.0.18 süre bitince "Hesabınız aktif değil" ekranını gösterir, grace yoktur. Bilinen durum, kayıt henüz duyurulmuyor.
- Mevcut firmaların bitiş tarihleri değişmez (Arslan Perde, Demo, Rahmi Usta).

## 7. Alt görevler
- **W4c-1:** migration + testler, commit.
- **W4c-2:** e-posta metinleri, commit.
- **W4c-3:** panel (Paketler, Ana sayfa, yönetici ayarları ve listeleri), commit.

## 8. PM doğrulaması
- Uzakta kuru çalıştırma, sahibinin onayıyla `db push`, salt okunur denetim (plans satırları, izinler).
- Canlıda sahibinin yeni bir e-postasıyla kayıt → Ana sayfada deneme kartı. Sonra deneme hesabı onayla silinir.
