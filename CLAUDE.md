# Perde App

Perde dükkanları için iPad saha ölçü + arşiv uygulaması. Ustanın kağıda yaptığı parametrik pencere çizimini tablete taşır.

## Tek doğru kaynak

Bütün isterler, kararlar ve gerekçeler burada:

```
%USERPROFILE%\dev\knowledge\projects\perde-app\perde-app-teknik-isterler.md
```

Vault'ta `disiplin` skill'i var (kod standartları). Session başında yükle.

**İşe başlamadan önce oku.** Bu dosya onun özeti değil, sadece sessizce ihlal edilmesi kolay olan kuralların hatırlatıcısı. Çelişki olursa isterler belgesi kazanır.

Yardımcı belgeler aynı klasörde: `perde-app-gorusme-2026-07-24-usta.md` (kağıt anatomisi, terim sözlüğü), `perde-app-tasarim-prompt-tablet.md` (özellikle "KODA GEÇERKEN TAŞINACAK NOTLAR").

## Şu an: Faz 0

Çizim prototipi. **Kalıcılık yok, giriş yok, DB yok, senkron yok, fiyat yok, PDF yok.** Veri RAM'de durur.

Kapsam isterler belgesi §2'de (F0-1 … F0-11). Listede olmayan hiçbir şey eklenmez.

~~Faz 0 bitince kod yazmayı bırak, ustayla süre testi yap.~~ **2026-09-14'te değişti (sahibi kararı, `contracts/FAZ0_CONTRACT.md` §7n):** süre testi kapısı ertelendi. G10 bitince sıradaki iş sipariş akışı ekranları (müşteri → sipariş → ölçü). Usta testi o ekranlar bitince **tam akışta** yapılır. "Hangi adım yavaşlattı" notu ekran ekran tutulur. Bu tartışmayı yeniden açma.

## Sessizce ihlal edilen kurallar

1. **Boş ölçü `NULL`'dur, `0` değil.** Uygulama boş alana otomatik `?` basar. `not null default 0` yazma, "Sil" tuşu alanı boşaltır, sıfırlamaz.
2. **Ham `Number()` yok.** Türkçe ondalık ayracı virgül, `Number("5,60")` = `NaN`. Tek bir `parseNum(str)` yaz (virgül → nokta, boş → `null`), her yerde onu kullan, testini geç.
3. **Çizimden VERİ çıkar, resim değil.** Serbest vektör editörü değil, **parametrik pencere kurucusu**: şablon kütüphanesi + sayı girişi + otomatik ölçekli render. Usta elle çizmez.
4. **Fiyat motoru yok.** Fiyat = `miktar × birim fiyat`. **2026-10-10 değişti (sahibi onayı):** kumaş miktarı pileden **önerilir** (genişlik × pile katsayısı + pay), mekanik m² ölçüden (genişlik × yükseklik) önerilir; usta öneriyi satırda düzeltebilir. Pile türleri (ad + katsayı) ve pay **perdecinin ayarıdır**, uygulama hazır sayı getirmez. Bilinmeyen kural varsa elle giriş bırak, **kural uydurma** (yuvarlama, minimum m² gibi).
5. **`supabase-js` sadece uzak modülde** (`mobile/src/remote/`, Faz 2'de). **2026-11-28 (sahibi onayı):** senkron modülü bu modülün parçasıdır; oturum, giriş ve RPC çağrıları da burada durur. Başka hiçbir dosyada import edilmez. Ekranlar yerel depoyla ve auth store'la konuşur.
6. **Uygulamada ödeme yok.** Satın alma, fiyat, abonelik satın alma ekranı veya ödeme linki yazılmaz (App Store 3.1.3, gerekçe isterler §4b). Kayıt ekranı da yok, kayıt web'de; tablette yalnız giriş. ~~Süre dolunca tek ekran~~ **2026-12-06 değişti (sahibi, vault faz2 §9.8):** süre dolunca 7 gün tolerans (tam kullanım + sahibine şerit), sonra **salt okunur** (görür, arar, PDF alır, Yedek Al; yazamaz) + şerit "Hesabınız aktif değil. Kayıtlarınızı görebilir ve PDF alabilirsiniz. Sistem yöneticinizle görüşün." Tam kilit yalnız pasif kullanıcıda. Web sitesi, numara, "tam kullanım için" gibi yönlendirme yok (2026-09-15 kararı, isterler §4b).
7. **Piksel sabitli yerleşim yok.** Tasarım iPad ölçüsünde çizildi, hedef Android tablet. Ölçüler oran olarak alınır.
8. **Yeni tasarım turu açma.** Görsel referans `design/` altında. Sayısal kararlar isterler belgesinde ve tasarım notlarında yazılı, göz kararı değer çıkarma.

## Stack

React Native + Expo, TypeScript baştan sona, `@shopify/react-native-skia` (çizim), `expo-sqlite` (Faz 1), `expo-print` (Faz 1 PDF).

**GÜNCELLENDİ 2026-10-20 (perdeci kararı): şimdilik yalnız Android.** Apple Developer yıllık ~5k TL bulundu, iOS ertelendi; aşağıdaki iOS/iPad notları ileride iPad isteyen olursa geçerli (hazırlık `contracts/archive/IOS_HAZIRLIK_CONTRACT.md`). ~~Tablete güncelleme: release APK WhatsApp ile~~ **2026-12-04:** perdeci uygulamayı **Play kapalı testten** (erken erişim) alır; giriş kilidi açılınca üretime çıkılır. Güncelleme anında gelmez (inceleme + cihazın indirmesi), bu yüzden **bulut şemasına giren her revize ekleyerek yapılır:** yeni sütun null olabilir ya da sunucu varsayılanlı, yeni tablo eklenir; mevcut sütun silinmez, adı/anlamı değişmez. Yapılamıyorsa revize sürüm kapısını (`app.min_client_schema()`, `contracts/SENKRON_SURUM_CONTRACT.md`) yükseltir. Esnek yerleşim kuralı aynen geçerli.

~~**Hedef: iPad, yatay — öncelik iOS.**~~ (Karar **2026-09-15**'te değişti, sahibi ↔ perdeci görüşmesi: perdeci iPad şart koşuyor, prestij gerekçesiyle. Uygulama iki platforma da çıkacak ama **önce iOS**. 2026-09-09'un "Android tablet öncelikli" kararı bununla geçersizdir.)

Perdecinin elinde bugün bir **Android tablet** var, modeli bilinmiyor — ölçü ekranını orada denemek serbest ama hedef cihaz o değil. **iPad henüz alınmadı.**

Faz 0'da mağaza yok, geliştirme derlemesi cihaza doğrudan kurulur. **iOS'ta bunun bir bedeli var:** proje Expo Go'da çalışmaz (Skia gibi native modüller), gerçek iPad'e kurmak için geliştirme derlemesi + cihaz sağlaması gerekir, o da **ücretli Apple Developer hesabı** ister. Geliştirme makinesi Windows olduğu için Xcode yok; iOS derlemeleri **EAS bulut derlemesiyle** alınır. Yani iPad'de ilk kez çalıştırmak bir karar değil, bir hazırlık işi — plan yapılırken öne alınır.

**🔴 Esnek yerleşim şart.** Tasarım 1366x1024 iPad yatayına göre çizildi; hedef iPad ama uygulama Android tablette de çıkacak, üstelik hangi iPad alınacağı da belli değil — en boy oranı ve çözünürlük cihazdan cihaza değişir. İki platform hedefi bu kuralı **gevşetmez, sıkılaştırır**. Piksel sabitli yerleşim yazma. Üç parçalı düzen (sol oda listesi · orta tuval · sağ özellik paneli) dar ekranda bozulmamalı. Tasarımdaki ölçüleri oran olarak al, sabit değer olarak değil.

## İsimlendirme dili — GÜNCELLENDİ 2026-09-10

**Kod baştan sona İngilizce.** Dosya, klasör, fonksiyon, hook, store, component, değişken, tip ve alan adları — hepsi. `olcuStore`, `sablon.ts`, `toplamGenislik` gibi yarı Türkçe adlar kullanılmaz.

*Önceki kural "domain Türkçe, teknik kod İngilizce" diyordu ama kendi içinde tutarsızdı: "teknik İngilizce" örneği olarak verilen `useOrderDraft`'taki `order` zaten bir domain kavramı. Kod bu belirsizlikten kaydı; kural sahibi tarafından İngilizce lehine netleştirildi.*

**Tek istisna — ustanın ürün terimleri.** `ProductType` değerleri Türkçe ASCII kalır:

```ts
type ProductType = 'tul' | 'fon' | 'guneslik' | 'rustik' | 'stor' | 'dikey_stor' | 'zebra' | 'tul_stor' | 'jaluzi' | 'plise' | 'duvar_kagidi';
```

**2026-10-20:** `rustik` eklenir (Teslim Revize B, sahibi onayı): rüstik pencerenin kornisi, ayrı fiyatlı ürün (uzunluk, mt). Fondaki `hasRustik` anahtarı kalkar.

**2026-10-10:** `guneslik` eklendi (sahibi kararı, perdeci teyidi: sipariş kağıdında "GÜN"). Güneşlik pilesiz düz perde, ayrı ürün tipi; fon değil. Fiyat turu contract'ında koda girer.

Bunlar genel kelime değil esnaf terimi; `fon` için "drape" mi "curtain" mı belirsiz. Çeviri burada olmayan bir terminoloji uydurmak olur (isterler §7.5: tasarım aracı iki kez sektör kuralı uydurdu). Karşılığı net olan değerler çevrilir (parça tipi `wall`/`glass`, fon tarafı `left`/`right`).

**2026-10-07 değişti** (`contracts/archive/OLCU_MODELI_V2_CONTRACT.md`): `kornis` ve `toplama` tuvalden kalktı, `jaluzi` geldi. **Plise kıvrım değil, mekanik perde.** Tül/fona verilen kıvrımın adı **pile**, ayrı bir kavram, fiyat turunda gelecek; ikisini karıştırma. Şablonlar (`straight`, `stepped` …) ve işaretler (`curve`, `notch` …) kalktı.

**Diğer kurallar:**

- Türkçe karakter kullanma — zaten kod İngilizce, ama `tul`/`jaluzi` gibi istisna değerlerde de ASCII (`tul`, `tül` değil).
- **Kullanıcıya görünen metinler tam Türkçe** ve Türkçe karakterli. Bu değişmedi: arayüzde "Oda Ekle", "Odayı Sil", "Ölçü alınıyor" yazar.
- Aynı kavram iki isimle dolaşmasın. Kod `Room` diyorsa her yerde `Room` der.
- **Belge ↔ kod eşlemesi:** isterler §5 ve `perde-app-veri-modeli-rls.md` alanları Türkçe tanımlıyor. Faz 1'de SQLite şeması yazılırken karşılık tablosu `contracts/FAZ0_CONTRACT.md` §2b'dedir; oradan bak, kafadan çevirme.

## Depo

**Herkese açık** GitHub repo: `batuhanars/perde-studio`, dal `main` (2026-12-28 sahibi kararı: referans/portföy için açık kalır; `LICENSE` = tüm hakları saklıdır, açık kaynak lisansı eklenmez). Depoya anahtar, parola, gerçek müşteri ya da perdeci verisi girmez. (2026-12-05: `perde-app`tan yeniden adlandırıldı, sahibi onayı; eski adres GitHub yönlendirmesiyle çalışır. Yerel klasör `perde-app` kaldı, bilerek.)

**Yapı — 2026-10-21 (sahibi onayı, `contracts/MONOREPO_CONTRACT.md`):** klasör monorepo, workspaces yok; her uygulama kendi `package.json` + `package-lock.json`'ıyla.

- `mobile/` — tablet uygulaması (bu belgedeki kod kuralları bunun için). Komutlar buradan: `npx tsc --noEmit`, `npx jest`, `cd android && ./gradlew assembleRelease`. Paket adı `com.perdestudio.app` (Play, `contracts/PLAY_YAYIN_CONTRACT.md`).
- `landing/` — tanıtım sitesi (Nuxt, `perdestudio.com.tr`, Cloudflare Pages). Gizlilik politikası ve KVKK metni burada; mağaza başvurusundan önce yayında olmalı.
- `panel/`, `supabase/` — Faz 2.
- Kökte: `CLAUDE.md`, `TASK.md`, `contracts/`. Eski contract'lardaki yollar (`src/...`) taşıma öncesine aittir, `mobile/` altında okunur.

**KURAL DEĞİŞTİ — 2026-09-16 (sahibi kararı).** Eski kural "sahibi söyleyene kadar push yapma"ydı; 44 commit birikince kaldırıldı. Yeni kural:

> **Commit biriktirme. Bir özellik cihazda doğrulandıysa push et. Çalışmayan, bozuk bir şey push edilmez.**

Uygulaması:

- Push izni **artık her seferinde sorulmaz** — doğrulama geçtiyse push edilir.
- "Doğrulandı" demek: `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor · **değişen davranış emülatörde/cihazda görülmüş** (ölçülerek, ekran görüntüsünden göz kararı değil).
- Üçünden biri eksikse push **edilmez** — commit yerel kalır, eksik kapatılınca push edilir.
- Dev session'lar push **etmez**; cihaz doğrulaması PM'in işi (bkz. çalışma kalıbı), push da doğrulamayı yapanın.
- Biriktirmenin bedeli somut: 44 commit'lik iş tek makinede durdu; disk arızası ya da yanlış bir `git reset` hepsini götürürdü.

## Tasarım referansı

`design/` altındaki üç PDF (ustaya gönderilen Genel Bakış çıktıları):

- `perde-olcu-ekranlari.pdf` — çizim tuvali, 11 varyant
- `perde-siparis-ekranlari.pdf` — müşteri, sipariş akışı, hızlı ölçü, sipariş özeti, kilitli sipariş
- `perde-cikti-ekranlari.pdf` — teklif, imalat föyü, sözleşme, imza, kumaş kataloğu, ayarlar

Kaynak Claude Design projesi `iPad Oda Tasarımı` (id `0cfcd5e1-4fa0-48b5-a43a-62bfd41cb0ac`). `.dc.html` dosyaları dışa aktarılabilirse `design/` altına eklenecek; PDF görüntüyü verir, HTML değerleri (font, oran, boyut, renk) verir.

## Contract'lar ve görev takibi

Kod PM/Dev/Contract pattern'i ile yazılıyor (vault: `stack/claude-code/multi-session-pm-dev-contract.md`). PM (Opus) plan yapar ve contract yazar, kod yazmaz; dev session (Sonnet) contract'ı tek doğruluk kaynağı kabul eder.

- **`contracts/`** — faz/sprint contract'ları. **2026-11-04: dükkân revizesi dört turu (J, K, L, M) BİTTİ, emülatörde doğrulandı, `archive/`de; kararlar vault `perde-app-gorusme-2026-11-03-usta.md`. Sırada perdeciye gösterim ve revize.** **Önceki: `TESLIM_REVIZE_A_CONTRACT.md` → `TESLIM_REVIZE_B_CONTRACT.md`, ayrıca `TESLIM_REVIZE_D_CONTRACT.md`** (D bağımsız, migration yok: Arşiv ekranı, yalnız arşivden silme, imzalı silinmez, sipariş numarası geri verilmez, müşteri/pile en yeni üstte. B, C (C1–C4) ve E (tuş takımı, Hediye emojisi, kanat etiketi) BİTTİ (2026-10-21, emülatörde doğrulandı). Revize turları kapandı; sırada perdeciye APK, sonra Faz 2. **Sıra (2026-10-20, sahibi): A → D → B → C.** A+D birinci APK, B+C ikinci APK; B = v11, çift tül + tül ölçüsü + rüstik ayrı ürün (`rustik`) + zincir yönü + siparişe dahil anahtarı + panelde en yeni üstte. Doğrulama emülatörde release APK ile; tablete sahibi WhatsApp'tan APK gönderir, imza RN standart debug anahtarı olduğundan üstüne kurulum veriyi korur. Revizeler (A–D) bitince Faz 2: web + Supabase tasarımı). (2026-10-20: tablet perdeciye teslim edildi, tanıtım revizeleri üç tura bölündü: A = iskonto yüzde (eskiler tutar kalır), sipariş notu iki PDF'te, dosya adında müşteri adı, fiyat penceresinden pile ekleme + güneşlikte pile, aksesuarda Hediye; B = çift tül (sınırsız) + tül ölçüsü pencereden (yükseklik yalnız eşitse) + tülde rüstik; C = tuvalde ve PDF'te tül/güneşlik deseni, fon çizimi, PDF ölçü ekranıyla bire bir. Tablette gerçek veri var, migration veriyi korur). Önceki: (2026-10-15: sözleşme + imza BİTTİ, `archive/SOZLESME_IMZA_CONTRACT.md`, tablette 7/7 · sahibi kararı: sözleşme + imza Faz 3'ten Faz 1'e, perdeciye teslimden önce; metni perdeci Ayarlar'dan madde madde girer, hazır madde yok; satıcı da her seferinde imzalar; web beklenmez. Turlar C1 sözleşme metni → C2 ekran + imza → C3 imzalı PDF, hepsi bitti. Sıradaki: Faz 1 kapısı (perdeciye teslim, 1 hafta gerçek iş); Faz 2 tasarımı paralel, konu senkron). Önceki: (2026-10-14: iOS hazırlığı bitti, `archive/IOS_HAZIRLIK_CONTRACT.md`, `0e695d0`: yalnız iPad + tam ekran, `eas.json` development + preview, expo-dev-client, iOS dalları okundu, kesin hata yok; Android tablette regresyon yok. **iPad gelince ilk iş o contract'ın §4 listesi** (madde 0: expo-constants + expo-linking ilk EAS derlemesinden önce). Sahibi kararları: yalnız iPad, Apple hesabı şahıs adına. Sıradaki: Faz 2 tasarımı, kod değil — vault `perde-app-faz2-tasarim.md`; §1 hesaplar ve yetkiler 2026-10-14'te karara bağlandı, sıradaki konu senkron). Önceki: (2026-10-13: hız turu kapandı. `archive/HIZ_OLCUMU_CONTRACT.md` ölçüm + `archive/ARAMA_HIZI_CONTRACT.md` düzeltme H1–H3: arama `foldTurkish` yerel ayarsız + önbellekli dizin, müşteri ekranı `FlatList`. Tablette Y3: arama donmuyor, Arşivdekiler 0,33 sn; açılış 3,2 sn ve 36 pencereli siparişte Özet 1,2 sn ⚠, kabul edildi, veri büyüyünce yeniden ölçülür (§8). Sıradaki: iOS hazırlığı). Önceki: (2026-10-13: `HIZ_OLCUMU_CONTRACT.md` ölçüm turu bitti, emülatörde; arama Y3'te 29 sn/tuş, soğuk açılış 5,5 sn; ölçü ekranı, özet, PDF, kalıcı yazım eşik içinde). Önceki: (2026-10-13: F1-4'ün kalanı `archive/SIPARIS_BASLIGI_CONTRACT.md` bitti, tablette 4/4: model no + sipariş notu Sipariş Özeti'nde, belgeye basılmaz. **Faz 1 özellik listesi F1-1 … F1-11 tamam.** Sıradaki: çok kayıtla hız ölçümü). Önceki: (2026-10-13: F1-10 arşiv arama bitti, tablette 6/6, `archive/ARSIV_ARAMA_CONTRACT.md`; sahibi kararları: sonuç sipariş satırları, tek arama kutusu, Arşivdekiler çipi + Arşivden Çıkar. **Faz 1'in kod kapsamı kapandı; sıradaki kapı: perdeci 1 hafta gerçek işte.** Önceki: küçük tur `archive/ROZET_RAIL_CONTRACT.md` bitti, tablette 4/4: dört durumlu rozet Tamamlandı/Eksik ölçü var/Ölçü alınıyor/Taslak, PDF çizim kırpılması, sol menüde firma adı ayardan. Önce: F1-9 Müşteri Teklifi + İmalat Föyü bitti, tablette 8/8, `archive/PDF_BELGE_CONTRACT.md`; sahibi kararları: logo ayrı tur, paylaş + yazdır, yalnız kilitli sipariş, notlar basılmaz, Ayarlar = firma kartı + kart içi sekmeler; sıradaki F1-10 arşiv arama). Arşivde ayrıca `archive/FIYAT_DUZELTME_CONTRACT.md` (D2: otomatik miktar yalnız girdisi değişen katmanda; D4: `AppText` className rengi varyant rengini ezer). Yürürlükte kalanlar: `FAZ0_CONTRACT.md`, `SIPARIS_AKISI_CONTRACT.md` (§10 hariç) ve arşivdeki `archive/FIYAT_CONTRACT.md` (§10'da açık gözlemler 1–4), `archive/OLCU_MODELI_V2_CONTRACT.md` , `archive/KALICILIK_SQLITE_CONTRACT.md`, `archive/STORE_REFACTOR_CONTRACT.md` `archive/YEDEKLEME_CONTRACT.md` ve `archive/TASARIM_UYUMU_CONTRACT.md` (iş bitti, kararları geçerli; F1-11 için WAL bulgusu ve §8 gözlemleri orada). Biten contract silinmez, `contracts/archive/` altına taşınır ("ne anlaşmıştık?" sorusunun cevabı orada durur).
- **`TASK.md`** — canlı ilerleme, kökte kalır. Dev kutu işaretler, **yeni madde açmaz** (o scope creep, PM'in işi).

Dev session contract dışına çıkma ihtiyacı duyarsa durur, PM'e döner. Mimari karar dev session'da verilmez.

## Şu an: Faz 1 kodu bitti (F1-10 dahil), sırada Faz 1 kapısı (2026-10-13)

Kalıcılık bitti (S0–S4, tablette 12/12, `6789c8b`); contract'ı `contracts/archive/`de. Veri SQLite'ta, normalize tablolar, tek yazım yolu store farkı, arşiv = `archived_at` (silme ≠ arşiv). Store refactor de bitti (`e72caa7`, tablette doğrulandı): `measurementStore.ts` kök + `src/store/measurement/` altında konu dosyaları. **F1-11 yedekleme bitti (2026-10-10):** B1 `e2ade77` + B2 `13e4961`, SM-X210'da 6/6 (yedek Drive'a, kaldır-kur-geri yükle tam döngü). Contract arşivde. **Tasarım uyumu da bitti (2026-10-10, `b8cd2b1`, tablette 5/5).** **Fiyat turu da bitti (2026-10-12, P1–P3c, tablette 7/7):** katalog, pile + pay ayarı, miktar formülü, güneşlik. Contract arşivde. **Sipariş Özeti (F1-7) da bitti (2026-10-12, O1 `7664342` + O2 `d0a6ff7`, tablette 6/6):** para zinciri, iskonto/kapora, aksesuar kalemleri, teslim tarihi. **F1-8 kilit de bitti (2026-10-12, L1 `584b1a8` + L2 `c213b7e`/`29888e1`, tablette 6/6):** `orders.locked_at`, store koruması, salt okunur ölçü ekranı. **F1-9 PDF de bitti (2026-10-13, D1 `7dacf3c` + D2 `0820586`/`7c8fa6b`/`de6f9fc` + D2b `9092506` + D1b `0e1f929`, tablette 8/8):** firma bilgileri (migration v6), `expo-print`, saf belge modeli + SVG pencere çizimi + gömülü Barlow, paylaş/yazdır, Ayarlar firma kartı + kart içi sekmeler. **F1-10 arşiv arama da bitti (2026-10-13, A1 `020a21f` + A2 `4a57db3` + A2b `4a0146b` + A2c `d5cc958`, tablette 6/6).** F1-4'ün kalanı (model no + not) da bitti (2026-10-13, `3d5b087`, tablette 4/4). Sıra (2026-10-13, sahibi PM'e bıraktı): F1-4 kalanı → çok kayıtla hız ölçümü → iOS hazırlığı (Windows'ta yapılabilen) → Faz 2 tasarımı (kod değil). Giriş ekranı Faz 2'de, sunucuyla; yerel sahte giriş yazılmaz. Sonra: Faz 1 kapısı — perdeci 1 hafta gerçek işte (isterler §1); kod dışı paralel: ödeme → Apple Developer → iPad.

**Sıra (2026-10-09):** ~~SQLite~~ → ~~store refactor~~ → ~~F1-11 yedekleme~~ → ~~tasarım uyumu turu~~ (oda listesi kart, `design/dc`'ye uyum + §8 gözlemleri) → ~~fiyat~~ → ~~Sipariş Özeti (F1-7)~~ → ~~F1-8 kilit~~ → ~~F1-9 PDF~~ → ~~F1-10 arşiv arama~~ → ~~sözleşme + imza~~ (2026-10-15 eklendi ve bitti) → Faz 1 kapısı (1 hafta gerçek kullanım).

**Kapı açıldı (2026-10-10):** F1-11 bitti; perdeciye gerçek müşteri girdirilebilir (Kalıcılık contract §9 kapısı).

## Çalışma sırası (Faz 0)

1. Expo + TypeScript + Skia iskeleti, iPad yatay hedefli. Simülatörde boş ekran çalışsın.
2. **Önce veri tipleri** (isterler §5 hiyerarşisi, `null` semantiği dahil), sonra ekran. Ekran state'i tiplerden türesin, tersi değil.
3. `parseNum` + toplam hesaplama + satır içi toplama ("180+5"), testleriyle.
4. Tuval: şablon pencere → genişlik parçaları → parça başına yükseklik → ölçekli render → `?` → ürün katmanı.
5. ~~Dur. Süre testi.~~ → Sipariş akışı ekranları, sonra tam akışta usta testi (§7n).
