# Sipariş Akışı Contract — Faz 1 ekran iskeleti

> **Açıldı:** 2026-09-15 · **Statü:** aktif
> **Kaynak sırası (çelişkide üstteki kazanır):**
> 1. `knowledge/projects/perde-app/perde-app-teknik-isterler.md` §3 (F1-1…F1-5), §5 (veri modeli), §7 (kırmızı çizgiler)
> 2. `knowledge/projects/perde-app/perde-app-ekran-haritasi.md`
> 3. `Perde Sipariş Akışı.dc.html` — **repoda değil**, Claude Design projesinde
>    (`0cfcd5e1-4fa0-48b5-a43a-62bfd41cb0ac`). PM `DesignSync` ile okur ve değerleri
>    bu contract'a işler; **dev contract'taki değerleri kullanır**, PDF'ten göz kararı
>    değer çıkarmaz. Contract'ta olmayan bir değer gerekiyorsa dev durur, PM'e sorar.
> 4. Bu contract'ın yorumu
>
> Ölçü ekranıyla ilgili bütün kararlar `contracts/FAZ0_CONTRACT.md` §7b…§7n'de
> geçerliliğini koruyor. Bu contract onu ezmez, üstüne bina eder.

---

## 1. Bu iş ne, ne değil

FAZ0_CONTRACT §7n gereği: G10 bitti, sıradaki iş sipariş akışı ekranları ve
**kapsamı ayrı contract'a yazılır**. Bu o contract.

**Bu artık Faz 0 değil, Faz 1'in ekran iskeleti.** Hiyerarşi isterler §3'ten:
`Müşteri → Sipariş → Oda → Pencere → Ürün katmanı`. Faz 0 zincirin son iki
halkasını yaptı; bu iş ilk iki halkayı kuruyor ve ölçü ekranını bir siparişin
içine oturtuyor.

Faz 1'in geri kalanı (kalıcılık, fiyat, PDF, kumaş kataloğu, arşiv, yedekleme)
bu contract'ın dışında — her biri kendi turunda, kendi contract'ıyla.

## 2. Sahibi kararları — 2026-09-15

Dördü de sahibinin kendi kararı, gerekçeleriyle birlikte soruldu ve onaylandı:

1. **Para yok.** Tasarımın sipariş özeti baştan aşağı tutar dolu (liste toplamı,
   iskonto, anlaşılan tutar, korniş, kapora, kalan, TL/m²). Bu turda **hiçbiri
   çizilmez**. Gerekçe: fiyat kuralı belirsizken ekran kurup sonra sökmek.
   Fiyat kendi turunda gelir (isterler F1-7 zaten kalem kalem tanımlı).
   > Karıştırılmasın: CLAUDE.md §6'nın *"uygulamada ödeme yok"* kuralı App Store
   > 3.1.3'tür, **abonelik satın alımını** yasaklar (Batuhan ↔ perdeci).
   > Perdecinin kendi müşterisine fiyat biçmesi bambaşka bir şeydir ve isterler
   > F1-7/F1-9'da **zorunludur**. Buradaki erteleme sıra kararıdır, yasak değil.
2. **Kalıcılık sonraki iş.** Müşteri ve sipariş RAM'de durur (Faz 0'daki gibi).
   Gerekçe: SQLite şeması kendi başına bir contract (isterler §5 + FAZ0
   §2b karşılık tablosu); ekran akışıyla karıştırmak riski ikiye katlar.
   **Sonuç kabul edilmiş durumdur:** uygulama kapanınca girilen müşteri gider.
3. **Hızlı Ölçü kapsamda ama ikinci turda.** İlk verilen "kapsam dışı" kararı,
   isterler F1-3'ün *"Hızlı Ölçü opsiyonel değil: 23 gözlü kış bahçesi işini
   çizdirmeye kalkarsan usta uygulamayı bırakır"* cümlesi önüne konunca
   düzeltildi. Kapsamda, sırası ikinci.
4. **Kenar öğeler çizilmez.** Sol menüde yalnız "Müşteriler"; Kumaş Kataloğu ·
   Ayarlar · Profil yok. Sipariş özetindeki Teklif · İmalat Föyü · Sözleşme
   düğmeleri yok. Gerekçe: çalışmayan düğme ustada "bozuk" hissi yaratır.
5. **Sol menünün tepesi firma kimliğidir: logo + firma adı** (2026-09-15, Tur 1a
   taramasından sonra). Tasarımdaki "Ölçüm" başlığı **kalkar**. Gerekçe (sahibi):
   perdeci Ayarlar'dan firma logosunu ekleyebilecek (ekran haritası "Ayarlar →
   Firma & Logo"); uygulamanın içinde kimlik dükkanın kimliği olmalı, uygulamanın
   adı değil — uygulamanın adı zaten ana ekran ikonunda. **Logo verisi bu
   contract'ta yok** (Ayarlar ekranı ve logo saklama sonraki turların işi, isterler
   §4: logo Storage Faz 2), o yüzden logo yuvası **logosu olmayan dükkanın gerçek
   hâlini** gösterir: firma adının baş harfleri. Sahte logo çizilmez.

## 3. Kapsam ve sıra

### Tur 0 — Navigasyon iskeleti
Tek ekranlı uygulamadan çok ekranlıya geçiş. Kendi commit'i, cihazda
doğrulanır, **üstüne hiçbir özellik yazılmadan** kapanır. Detay §5.

### Tur 1 — Müşteri → Sipariş → Ölçü
- Müşteri listesi (arama, filtre, boş durum)
- Yeni müşteri (tasarımda yok, §7a-3'te tanımlandı)
- Müşteri detay (bilgi kartı, Ara/Konum, sipariş listesi)
- "Yeni Sipariş" → sipariş oluşur → **doğrudan Detaylı Ölçü ekranı** açılır
- Ölçü ekranının üst barı artık gerçek müşteri ve siparişi gösterir (§8)

**Tur 1 ekran ekran bölündü (sahibi kararı 2026-09-15).** G10'da işe yarayan
ritim: küçük parça → cihazda tara → sonraki. İki alt tur:

- **Tur 1a — Müşteri listesi + Yeni Müşteri.** `Customer` tipi, store, liste
  (rail · üst şerit · arama · filtreler · kart ızgarası · boş durum) ve
  "Yeni Müşteri" kutusu. Kutu **yalnız oluşturma kipiyle** doğar; §7a-3'ün
  "tek component, iki kip" kuralı geçerli ama **düzenleme kipi Tur 1b'de**
  eklenir — giriş noktası (müşteri detayındaki ⋮) o turda geliyor, kip bir tur
  boyunca ölü kod olarak beklemez.
- **Tur 1b — Müşteri detay.** Detay ekranı, düzenleme kipi, rail tepesinin logo +
  firma adına geçmesi (§2/5), müşteri kartından ve kayıttan detaya gitme, uygulamanın
  açılış ekranının müşteri listesi olması.
- **Tur 1c — Sipariş + ölçü bağlantısı.** `Order` tipi, odaların siparişin altına
  taşınması, "+ Yeni Sipariş", sipariş listesi, ölçü ekranının sipariş bağlamına
  girmesi (§8).

**Tur 1b'nin sınırları (ikiye bölmenin bedeli, bilerek kabul edildi):**
- **"+ Yeni Sipariş" düğmesi Tur 1b'de ÇİZİLMEZ** — ne üst şeritte ne boş durumda.
  `Order` Tur 1c'de geliyor; şimdi çizilirse bir tur boyunca ölü düğme olur (§2/4).
  Detaydaki sipariş bölümü yalnız başlığı ("Siparişler · 0") ve boş durum metnini
  ("Bu müşterinin siparişi yok.") gösterir.
- **Açılış ekranı müşteri listesi olur, ölçü ekranı kendi route'una taşınır.**
  Tur 1c'ye kadar ölçü ekranına uygulamanın içinden gidilmez; PM doğrulaması derin
  bağlantıyla yapılır. Geçici bir "ölçüye git" düğmesi **konmaz**.
- **Geri tuşu burada ilk kez sınanır:** detaydan listeye döner, listede (kökte)
  uygulamadan çıkar. Tur 0'ın yarım doğrulanan kriteri Tur 1b'de kapanır.

**Tur 1a'da sapma:** §7a-3 "kaydedince doğrudan detayına gidilir" diyor ama detay
Tur 1b'de. Tur 1a'da kaydedince kutu kapanır ve müşteri listede görünür; detaya
gitme davranışı Tur 1b'de bağlanır. Bu geçici, contract'ın kuralı değişmedi. **Tur 1b'de kapanır.**

**Tur 1'in bitiş çizgisi:** "müşteri eklendi → siparişi açıldı → ölçü ekranı o
siparişin içinde açıldı → geri dönünce sipariş listede duruyor." Uçtan uca
yürüyen, ustaya gösterilebilir bir akış.

### Tur 2 — Mod seçimi + Hızlı Ölçü
- Mod seçimi ekranı (iki kart)
- Hızlı Ölçü ekranı: grup, göz, ortak yükseklik, genişlik listesi
- Kendi veri yapısı ve kendi testleri

**Mod seçimi ekranı bilerek Tur 1'de değil, Tur 2'de.** Tur 1'de yazılsaydı
Hızlı Ölçü kartı iki tur boyunca ölü bir düğme olurdu — §2/4'ün gerekçesiyle
çelişirdi. Tur 1'de "Yeni Sipariş" doğrudan Detaylı Ölçü'ye gider; Tur 2 o
adımı araya ekler ve siparişin `mode` alanını doldurur.

### Bu contract boyunca OLMAYACAK

Para ve tutar alanları · kalıcılık (SQLite) · senkron ve çevrimdışı rozetleri ·
kumaş kataloğu · ayarlar · profil · PDF üretimi · sözleşme ve imza · siparişi
kilitleme · arşiv arama · mail gönderimi · giriş ekranı ve roller · sipariş
özeti ekranı.

> Sipariş özeti (F1-7) neden yok: para çıkarılınca geriye oda/ürün satırları ve
> miktarlar kalıyor, ekranın kendisi tutar üzerine kurulu. Fiyat turuyla
> birlikte gelmesi doğru.

## 4. İsterler eşlemesi

| İster | Karşılığı | Tur |
|---|---|---|
| **F1-1** Müşteri CRUD (ad zorunlu, telefon, adres; Ara/Konum kısayolları) | §7a, §7b | 1 |
| **F1-2** Müşteri detay = müşteri bilgisi + **sipariş listesi** (ölçü listesi değil) | §7b | 1 |
| **F1-3** Yeni sipariş → mod seçimi (Detaylı / Hızlı) | §7c, Tur 2 | 1 + 2 |
| **F1-4** Sipariş başlığı: tarih, teslim tarihi, model no, not | §6 (alanlar açılır, düzenleme fiyat turunda) | 1 |
| **F1-5** Sipariş Çalışma Ekranı = Faz 0 tuvali + **sipariş/oda bağlamı** (kalıcılık hariç) | §8 | 1 |

## 5. Navigasyon kararı — MİMARİ, KİLİTLİ

**Karar: Expo Router.** `App.tsx`'in kendi notu da bunu öngörüyordu
(*"Faz 1'de müşteri/sipariş ekranları gelince Expo Router açılacak"*).

**Bedeli dürüstçe:** `expo-router` yanında `react-native-screens` ve
`react-native-safe-area-context` **native modüllerdir**. Mevcut development
build'i geçersiz kılar, **bir kez Gradle derlemesi** gerekir (`expo run:android`).
FAZ0 §7k'de `react-native-gesture-handler` bu gerekçeyle elenmişti; burada
sonuç tersine çıkıyor, çünkü:

- Faz 1'de gelecek ekran sayısı ondan fazla (müşteri, sipariş, hızlı ölçü,
  özet, kumaş kataloğu, arşiv, ayarlar, PDF önizleme). Elle yazılmış bir
  `screen` switch'i o ölçekte geri tuşu, geçmiş ve derin bağlantıyı kendi
  başına taklit etmeye başlar — yani yarım bir router'ı biz yazarız.
- Android donanım geri tuşu şu an uygulamadan çıkıyor. Çok ekranlı akışta bu
  kabul edilemez; router bunu hazır getirir.
- Yeniden derlemenin en ucuz anı **şimdi**: makine hazır, iki özellik turu
  arasındayız, taşınacak ekran sayısı bir.

**Elenen alternatifler:** React Navigation native-stack (aynı native
bağımlılıklar, dosya tabanlı yönlendirmenin düzeni yok) · Zustand'da `screen`
alanıyla elle switch (native bağımlılık yok ama yukarıdaki üç madde).

**Tur 0'ın kabul kriteri:**
- `app/` dizini kurulur, `main` alanı `expo-router/entry` olur, `App.tsx`'in
  font yükleme mantığı kök layout'a taşınır (fontlar yüklenmeden ekran render
  edilmez kuralı **aynen korunur**, FAZ0 §4).
- Mevcut Ölçü Ekranı bir route olarak açılır ve **hiçbir davranışı değişmez**;
  234 test geçmeye devam eder.
- Cihazda yeni derleme kurulur, ölçü ekranı G10'daki gibi çalışır (PM tarar).
- Ekran arası geçiş animasyonu ve geri tuşu çalışır.
- **Tur 0'da başka hiçbir şey yapılmaz.** Yeni ekran yazılmaz.

### 5b. iPad'de donanım geri tuşu YOKTUR (PM, 2026-09-16)

§5'in geri tuşu gerekçesi baştan sona **Android donanım tuşu** üzerine kurulu
("Android donanım geri tuşu şu an uygulamadan çıkıyor... router bunu hazır
getirir"). Hedef 2026-09-15'te **iOS/iPad önceliğe** dönünce bu çerçeve eksik
kaldı — iPad'de donanım geri tuşu **yok**. Sonuçları:

- **Ekrandaki geri düğmesi süs değil, iPad'de TEK çıkış yolu.** §8'in "üst
  barın solunda 48x48 geri düğmesi" maddesi artık isteğe bağlı bir incelik
  değil, iPad'de ekranın kilitlenmemesinin şartı. Sahibi bunu bağımsız olarak
  fark edip sordu (2026-09-16); zaten contract'ta yazılıydı, teyit edildi.
- **iOS'un karşılığı kenardan kaydırma** (edge swipe). Expo Router'ın native
  stack'i bunu hazır verir, **elle yazılmaz**; ama ekran `gestureEnabled`
  kapatırsa sessizce kaybolur. Kapatılmaz.
- **Kabul kriterleri iki platformda ayrı okunur.** Tur 1b'nin kapattığı
  "donanım geri tuşu detaydan listeye döner, kökte uygulamadan çıkar" kriteri
  **Android kriteridir**. iPad doğrulaması geldiğinde karşılığı: ekrandaki geri
  düğmesi + kenardan kaydırma çalışır, kökte kaydırma bir şey yapmaz (iOS'ta
  uygulamadan çıkış diye bir şey yok, olmaması doğrudur).
- Donanım geri tuşu desteği **kaldırılmaz** — Android da çıkacak.

## 6. Veri tipleri — önce tip, sonra ekran

FAZ0 §2'nin kuralı aynen: ekran state'i tiplerden türer, tersi değil. Adlar
İngilizce (CLAUDE.md), `ProductType` istisnası burada yok.

```ts
interface Customer {
  id: string;            // uuid, newId()
  name: string;          // zorunlu, boş olamaz (F1-1)
  phone: string | null;  // boş bırakılabilir
  address: string | null;
  createdAt: string;     // ISO
}

type OrderMode = 'detailed' | 'quick';       // F1-3; Tur 1'de hep 'detailed'
type OrderStatus = 'draft' | 'measuring';    // Tur 1'in tanıdığı iki durum

interface Order {
  id: string;                 // uuid — KİMLİK budur
  customerId: string;
  number: number;             // görüntü içindir, kimlik değildir (§9-2)
  mode: OrderMode;
  status: OrderStatus;
  orderDate: string;          // oluşturulunca bugün
  deliveryDate: string | null;// F1-4 — Tur 1'de boş doğar, düzenleme sonraki tur
  modelNo: string | null;     // F1-4
  note: string | null;        // F1-4
  rooms: Room[];              // Faz 0'ın mevcut Room tipi, olduğu gibi
}
```

Kurallar:

- **`null` semantiği korunur.** Boş alan `null`'dur, `""` değil, `0` değil
  (isterler §5, CLAUDE.md kural 1). Boş telefon `null` olarak durur.
- **Odalar siparişin altına taşınır.** Bugün `measurementStore` odaları
  köksüz tutuyor; Tur 1'de odalar seçili siparişin altında yaşar. Geçiş tek
  seferlik ve **davranış değiştirmez**: seçili sipariş yokken ölçü ekranı
  açılmaz (Tur 1'de ölçü ekranına yalnız bir siparişten girilir).
- **Sipariş numarası** RAM'de "mevcut en büyük + 1" ile üretilir, `Oda N`
  kuralının aynısı (FAZ0 §7b): sayıdan değil, var olan en büyük numaradan
  türetilir. Kalıcılık gelince kaynağı değişir, kimlik yine `id` kalır.
- Store: mevcut `measurementStore` kalıbı. Müşteri/sipariş için ayrı store mu
  aynı store mu — **dev kararı**, ama `selectRoom`/geçmiş yığını gibi mevcut
  eylemlerin sipariş değişince tutarlı kalması testlenir (FAZ0 §7m G10b: geri
  al/ileri al oda başına; sipariş değişince yığın karışmamalı).

### 6b. Tur 1c-1 — store kararı ve PM doğrulaması (2026-09-16, `5ba6653`)

**Dev'in store kararı KABUL EDİLDİ:** `customerStore` ayrı kalır, `Order` +
`Room` `measurementStore`a girer, `orderStore` açılmaz. Gerekçe (müşteri CRUD'u
oda/pencere mutasyonundan bağımsız bir yaşam döngüsü; sipariş bu hiyerarşiye
yalnız bir üst indeks ekliyor) sağlam, tam hâli `TASK.md` 1c-1 altında.

**PM doğrulaması (cihazda, soğuk açılış, `perdeapp://measurement`).** Oda
eklendi ("Ölçü alınıyor · Oda 1") · Düz Pencere eklendi, "2 ölçü eksik" ve
`?` yer tutucuları doğru · tuş takımıyla `180` girildi → "1 ölçü eksik",
panelde 180 · **Geri Al** değeri `?`'e döndürdü ve "2 ölçü eksik" geri geldi
· **İleri Al** 180'i geri getirdi. Yani **oda başına geçmiş yığını sipariş
kapsamı altında bozulmadı** — bu turun en riskli parçasıydı. Türkçe büyük harf
etiketleri ("GENİŞLİK PARÇALARI", "YÜKSEKLİKLER") yerinde. 308 test geçiyor
(294'ten), `tsc` temiz.

**Düzeltilen bir gerekçe — ayna bir BORÇTUR, tek doğruluk kaynağı değildir.**
Dev'in notu "ayrı store'larda yaşasaydı aynı veri iki yerde depolanırdı" diyor
ve bundan kaçındığını ima ediyor; **uygulama tam olarak bunu yapıyor.**
`Room[]` iki yerde duruyor: `orders[i].rooms` ve `state.rooms`. Tek store
içinde ve tek `set()` çağrısında yazılıyor olması bunu "tek kaynak" yapmaz,
yalnız **senkron penceresini daraltır**. Kabul ediliyor çünkü:
- senkron TEK yerden akıyor (`mutate()` + oda düzeyi eylemlerdeki açık
  `syncOrderRooms` çağrıları), dağınık değil;
- aynanın senkronluğunu doğrulayan bir test var ("ayna gerçekten senkron");
- temiz alternatif (`rooms`u `orders`tan TÜRETMEK) 8 ekran dosyasına dokunmayı
  gerektiriyordu, bu tur ekran dosyası açmıyordu.

**Ama borç olarak kayıtlıdır ve ödeme tarihi 1c-3'tür** (aşağıda, kutusu
açıldı). Risk somut: `mutate`/`syncOrderRooms` dışından `rooms` yazan herhangi
bir gelecek kod yolu aynayı **sessizce** kaydırır — testler o yolu bilmediği
için yakalamaz.

**Store'un adı DEĞİŞMİYOR — PM kararı, dev'in sorusuna cevap.** Dev "isim ve
olası bölünme 1c-3'te PM'e sorulacak" diye bıraktı. Cevap: `measurementStore`
adı **doğru kalıyor**, 8 dosyada import değiştirmek için churn üretilmez. Ad
zaten ölçü alanının tamamını tarif ediyor (sipariş → oda → pencere → ölçü).
Asıl sorun isim değil **ayna**; 1c-3'te çözülecek olan o.

**İleriye dönük kısıt (SQLite turu için, şimdi uygulanmaz).** Bu tipler RAM
tipleri; SQLite şeması kendi turunda yazılacak. O tur şunu **baştan**
sağlamalı, sonradan eklemek göç yazdırır: kimlikler uuid (auto-increment
`INTEGER` değil — iki cihazda çakışır) · her satırda kiracı kimliği (uygulama
çok kiracılı hedefleniyor) · `updated_at` · silme "satırı yok et" değil
işaretle (yoksa senkron "karşıda yok" ile "silindi"yi ayıramaz). `Order.id`
zaten `string`/uuid, doğru ayaktayız.

## 7. Ekranlar

**Ortak kurallar.** Renk ve tipografi `tailwind.config.js` token'larından gelir;
tasarımın hex'leri zaten orada (`primary #0E7C73`, `primary.dark #0B5D56`,
`primary.light #EAF4F3`, `text`, `text.muted`, `line*`, `surface*`). **Yeni
token yalnız gerçekten karşılığı olmayan değer için açılır**, gerekçesi
`tailwind.config.js`'e yazılır (mevcut dosyanın kalıbı). Piksel sabiti
yazılmaz: bölge genişlikleri `src/theme/layout.ts`'e oran + alt/üst sınır
olarak girer (FAZ0 §3). Tasarım çerçevesi 1366x1024.

### 7a. Müşteri listesi

**Sol menü (rail).** Genişlik 212/1366 ≈ **0.155 oran** (min 180, max 240),
zemin `primary.dark`, iç boşluk 20/12, öğe aralığı 6.
- ~~Üstte iki satır: "Ölçüm" + firma adı~~ → **§2/5 ile değişti.** Tepede tek
  satır: **logo yuvası + firma adı**, yan yana, dikeyde ortalı, aralık 12.
  - Logo yuvası 44x44, köşe 10, zemin `rgba(255,255,255,.14)`. Logo verisi
    olmadığı için içinde **firma adının baş harfleri** 17/700 beyaz —
    `initialsFromName` (Tur 1a) **yeniden kullanılır**, kopyası yazılmaz.
    İleride logo gelince yuva aynı kalır, içi görsel olur.
  - Firma adı **"Yıldırım Perde"** 17/700 beyaz, tek satır, taşarsa "…".
  - Temsilidir (G10d kalıbı): ad girişi yok, dokunulmaz.
  - Bu ölçüler **tasarımda yok, PM kararı** (tasarımın rail başlığı
    "Ölçüm" 19 + firma 12.5 idi; logo ile tek satıra inince gövde boyutu
    17'de birleştirildi). Opaklıklı zemin inline `style` ile verilir
    (Tur 1a-d dersi: NativeWind opaklık değiştiricisi burada güvenilmez).
- Tek gezinme öğesi: **"Müşteriler"**, seçili durumda. Min yükseklik 52,
  iç boşluk 0/14, köşe 10, metin 16.5/700, zemin `primary`.
  Kumaş Kataloğu · Ayarlar · Profil **yok** (§2/4).
- Altta kullanıcı bloğu: üstünde 1px beyaz-%16 çizgi, ad 14/700, altında rol
  12.5/500. Temsili; tasarımın kendi metinleri birebir: **"Yasin Usta"** ve
  **"Saha ekibi"**.
- Rail yalnız müşteri listesi ve müşteri detayında görünür (tasarımın kendi
  kuralı); ölçü ekranında görünmez.

**Üst şerit.** Yükseklik 76, zemin beyaz, altında 1px `line`, iç boşluk 0/24.
- Solda "Müşteriler" 26/700, `letter-spacing:-.01em`.
- Sağda **"+ Yeni Müşteri"**: yükseklik 52, iç boşluk 0/24, köşe 12, zemin
  `primary`, metin beyaz 17/700, altında 2px `primary.dark` gölge (tasarımın
  kendi düğme dili).
- **Çevrimdışı rozeti ("Çevrimdışı · 3 kayıt bekliyor") ÇİZİLMEZ** — senkron
  Faz 2 (§3 OLMAYACAK).

**Arama ve filtre.** İç boşluk 20/24/12, aralık 12.
- Arama kutusu: `flex-1`, yükseklik 56, 1.5px `line.strong`, köşe 12, zemin
  beyaz, ikon 21, ipucu metni 16.5 `text.label` — **"İsim veya telefon ara"**.
  Ad ve telefonda arar; büyük/küçük harf ve Türkçe karakter duyarsız.
- Filtre çipleri: yükseklik 56, iç boşluk 0/20, köşe 12, 16/700. Seçili çip
  zemin `primary` + beyaz; diğerleri beyaz + 1.5px `line.strong`.
  **Tur 1'de yalnız "Tümü" ve "Bu ay"** çizilir. Tasarımdaki **"Eksik ölçü"
  filtresi ÇİZİLMEZ**: müşteri seviyesinde "eksik ölçü" sayısı siparişlerin
  içindeki ölçülerden türer, o türetme fiyat/özet turunun işi; şimdi yazılırsa
  iki yerde iki farklı sayı çıkar.

**Kart ızgarası.** İç boşluk 6/24/24, aralık 12, tasarımda iki sütun —
**dar ekranda tek sütuna iner** (sabit sütun sayısı yazılmaz, FAZ0 §3).
- Kart: zemin beyaz, 1px `line.softer`, köşe 14, iç boşluk 14/16, min
  yükseklik 88, aralık 14, tamamı dokunulabilir.
- Baş harf kutusu 52x52, köşe 12, zemin `primary.light`, metin 19/700
  `primary.dark`. Baş harfler addan türer (ilk iki kelimenin ilk harfi).
- Ad 19/700 (tek satır, taşarsa "…"), telefon `font-num` 17/500 `text.muted`.
- Sağda: son sipariş tarihi `font-num` 17/600 `text.secondary`, altında
  sipariş sayısı rozeti (13/700, köşe 999, iç boşluk 3/10, zemin
  `primary.light`, metin `primary.dark`). **Kehribar "eksik ölçü" rozeti
  ÇİZİLMEZ** (yukarıdaki filtreyle aynı gerekçe).
- Müşterinin hiç siparişi yoksa tarih yerine "—", rozet "0 sipariş".

**Boş durum** (G10h kalıbı): ortada "Henüz müşteri eklenmedi." ve kesikli
çerçeveli "+ Yeni Müşteri" düğmesi; rail ve üst şerit durur, arama/filtre
çizilmez.

### 7a-3. Yeni / Düzenle müşteri — PLANDA VAR, TASARIMI YOK

Tasarım dosyasındaki beş ekranın hiçbiri müşteri oluşturma değil. Ama ekran
haritası bu ekranı **"Yeni/Düzenle Müşteri — geçerli, tablete uyarlanacak"**
diye listeliyor ve F1-1 müşteri **CRUD** istiyor. Yani ekran uydurulmuyor;
planda var, yalnız görsel tasarımı çizilmemiş. Aşağısı o boşluğu mevcut görsel
dille dolduruyor, yeni bir dil icat etmiyor:

- Şablon seçicinin (FAZ0 §7d) görsel dili: uygulama içi kutu, köşe 18, başlık
  şeridi 70, sağda 48x48 kapatma düğmesi. Sistem `Alert` kullanılmaz.
- Başlık: **"Yeni Müşteri"**. Üç alan, her biri yükseklik 56, 1.5px
  `line.strong`, köşe 12: **Ad** (zorunlu) · **Telefon** · **Adres**
  (çok satırlı, en az 3 satır).
- Telefon alanı sayısal klavye açar (`keyboardType="phone-pad"`); **biçim
  zorlanmaz, maskeleme yazılmaz** — ustanın yazdığı gibi durur.
- "Kaydet" yalnız ad doluyken etkin. Boş adla müşteri oluşmaz (FAZ0 §7b'nin
  "boş adlı oda oluşmaz" kuralının aynısı).
- Kaydedince müşteri listeye girer ve **doğrudan detayına gidilir** — tek
  dokunuşluk yol, FAZ0 §7b'nin "soru sorma, aç" refleksiyle tutarlı.
- Adres isterlerde "app seviyesinde zorunlu" diyor ama **Tur 1'de zorunlu
  tutulmaz**: usta sahada müşteriyi hızlı açıp adresi sonra yazabilmeli.
  Zorunluluk fiyat/teklif turunda anlamlı olur (teklifte adres basılır).
  → §9-1'de açık soru.

**Düzenleme aynı kutudur** (F1-1'in "U"su, ekran haritası "Yeni/**Düzenle**
Müşteri"). Müşteri detayındaki bilgi kartından açılır — alanlar dolu gelir,
başlık "Müşteriyi Düzenle", kaydedince kart güncellenir. Oluşturma ile
düzenleme **tek component**, iki kip; ikinci bir kopya yazılmaz (DRY).
Kartta düzenlemeyi açan öğe: G10k'nin oda satırındaki kalıbı — `more-vert`
ikonu, uygulama içi menü. Menüde Tur 1'de **tek satır** vardır:
"Bilgileri Düzenle". Silme §9-5'e bağlı, menüye konmaz.

### 7a-4. Tur 1a-d — PM cihaz doğrulamasında çıkanlar (2026-09-15, `9dee711` sonrası)

Tur 1a cihazda tarandı. **Çalışanlar:** rail ve üst şerit yerinde, boş durum
G10h kalıbında, kutu açılıyor, ad boşken "Kaydet" pasif ve dolunca etkinleşiyor,
telefon alanı sayısal klavye açıyor, kayıt listeye düşüyor, baş harfler doğru
("Ayse Cetin" → "AC"), telefonsuz müşteride "—", "0 sipariş" rozeti, arama
süzüyor, iki müşteride ızgara iki sütuna geçiyor. Altı düzeltme (altıncısını sahibi fark etti):

1. **Sol menüde hayalet metin.** Rail'in içinde, kart satırının hizasında
   "—" ve "0 sipariş" yazıyor (ölçülen yer: sol kenardan ~13-45dp, üstten
   ~205-228dp). Müşteri sayısından bağımsız, her zaman bir tane. Kartın sağ
   bloğunun içeriği rail'e taşıyor ya da fazladan bir kez çiziliyor. Kök nedeni
   dev bulsun; **yerleşimi tahminle düzeltme, önce neyin çizildiğini ölç.**
2. **Tek kart tüm satırı kaplıyor.** Tek müşteri varken kart ekran boyunca
   esniyor (~1600dp); iki müşteri olunca iki sütun doğru çalışıyor. Tasarım
   iki sütunlu ızgara: tek kart da **bir sütun genişliğinde** kalmalı, satırı
   doldurmamalı. Dar ekranda tek sütuna inme kuralı (§7a) aynen geçerli.
3. **"Kaydet" klavyenin arkasında kalıyor.** Kutu açık ve klavye açıkken
   Kaydet görünmüyor; kutunun içine dokunmak klavyeyi kapatmıyor. Tek çıkış
   donanım geri tuşu. FAZ0 §7f'de tuş takımı için zaten karar var ("pad konumu
   düzenlenen alanın ölçülen konumundan kaçırılır") — aynı ilke: **klavye
   açıkken kutu ve Kaydet erişilebilir kalsın**. Çözümü dev seçer (kutunun
   yukarı kayması, içeriğin kaydırılabilir olması vb.), yeni paket eklemeden.
4. **Kutu açılınca "Ad" alanı odaklanmıyor, klavye gelmiyor.** FAZ0 §7b ve
   G10i-2'nin kuralı: "Oda Ekle" sonrası ad alanı otomatik odaklanır, klavye
   açılır. Aynısı burada da geçerli olmalı — sahada her müşteri için fazladan
   bir dokunuş demek. G10l-1'in `Modal` yarışına dikkat: aynı tuzağa düşme,
   o turda bulunan çözümü kullan.
5. **Rail metinleri yer tutucuydu, gerçekleri yukarıda.** Firma "Yıldırım
   Perde", kullanıcı "Yasin Usta" / "Saha ekibi" (§7a). Dev'in "uydurma
   placeholder" uyarısı yerindeydi; değerler tasarımdan alındı.

6. **Sol menüde koyu çizilen metinler (sahibi fark etti).** Rail'in koyu
   yeşil zemininde bazı öğeler siyah/koyu çiziliyor: firma adı alt satırı,
   kullanıcı bloğundaki rol satırı ve üstündeki ayırıcı çizgi. Tasarımda
   rail'deki **her şey beyaz tonunda**: "Ölçüm" beyaz · firma adı
   `rgba(255,255,255,.62)` · kullanıcı adı beyaz · rol `rgba(255,255,255,.6)` ·
   ayırıcı çizgi `rgba(255,255,255,.16)` · seçili olmayan gezinme öğesi (ileride
   gelirse) `rgba(255,255,255,.78)`. Kök neden büyük ihtimalle G10g'deki
   `AppText` boyut çakışmasının renk karşılığı (varsayılan metin rengi sınıfı,
   verilen rengi eziyor) ya da opaklıklı renk sınıfının NativeWind'de
   uygulanmaması — **dev ölçsün, tahminle ezme**. Aynı çakışma başka ekranlarda
   da varsa kök nedenden çözülür, rail'e özel yama yapılmaz.

**Kabul edilen dev kararları (geri alınmayacak):** `lib/text.ts` DRY refactor'ü
(`normalizeRoomName` ona delege ediyor, davranış birebir aynı, FAZ0 testleri
dokunulmadan geçiyor) · "Eşleşen müşteri bulunamadı." metni (sınır durumu,
sessiz boşluktan iyi) · `LAYOUT.customerFormBox` ve kart genişliği için
JSDoc'la işaretlenmiş dev kararları (contract sayı vermiyordu).

### 7b. Müşteri detay

**Üst şerit** (76, beyaz, 1px `line`): solda 48x48 geri düğmesi (köşe 12, 1px
`line`, zemin `surface.raised`) + müşteri adı 26/700; sağda **"+ Yeni Sipariş"**
(listedeki yeşil düğmeyle aynı ölçüler).

**Bilgi kartı.** Zemin beyaz, 1px `line.softer`, köşe 14, iç boşluk 18/20,
aralık 24.
- Avatar 66x66, köşe 16, zemin `primary.light`, 23/700 `primary.dark`.
- Üç sütun (1fr · 1fr · 1.4fr, aralık 20), dar ekranda alt alta iner:
  **Telefon** · **Müşteri No** · **Adres**. Etiketler 12px, `letter-spacing:.1em`,
  büyük harf, `text.label` 700. Telefon `font-num` 23/600; adres 17/500
  `text.secondary`, satır yüksekliği 1.3.
  **Müşteri No Tur 1'de ÇİZİLMEZ** (§9-2) — sütun iki sütuna iner.
- Sağda iki düğme, yükseklik 56, iç boşluk 0/22, köşe 12, 16/700:
  **Ara** (1.5px `primary`, metin `primary.dark`) → `tel:` bağlantısı;
  **Konum** (1.5px `line.strong`, metin `text.secondary`) → harita sorgusu.
  `Linking` ile açılır, **yeni paket eklenmez**. Telefon ya da adres `null`
  ise ilgili düğme pasif görünür (dokunulunca hiçbir şey yapmaz değil —
  **görünürde pasif**, ustanın boşuna dokunmaması için).

**Sipariş listesi** (F1-2 — ölçü listesi değil, sipariş listesi).
- Başlık satırı: solda "Siparişler · N" (12px, büyük harf, `text.label` 700),
  sağda "Son sipariş GG.AA.YYYY" 14/600 `text.label`.
- Tablo: zemin beyaz, 1px `line.softer`, köşe 14. Başlık şeridi zemin
  `surface.raised`, altında 1px, iç boşluk 12/18, 12px büyük harf.
- Sütunlar — tasarım altı sütun veriyor
  (`130 130 130 1fr 190 170`), **"Tutar" sütunu çıkarılır** (§2/1):
  **Sipariş · Tarih · Oda · Özet · Durum**.
- Satır: min yükseklik 72, iç boşluk 16/18, altında 1px `surface.alt`,
  tamamı dokunulabilir → o siparişin ölçü ekranını açar.
  Sipariş no `font-num` 21/700, tarih ve oda sayısı `font-num` 20/500
  `text.secondary`, özet 16/500 `text.muted` (tek satır, taşarsa "…").
- **Özet metni türetilir, elle yazılmaz:** siparişteki ürün tiplerinin tekil
  listesi + pencere sayısı — örn. "Tül, Fon, Stor · 8 pencere". Hiç pencere
  yoksa "Ölçü alınıyor".
- Durum rozeti: 14/700, köşe 999, iç boşluk 6/12. **Tur 1'de iki durum:**
  `draft` → "Taslak" (zemin `surface.alt`, metin `#5A6A6B`, 1px `line.soft`),
  `measuring` → "Ölçü alınıyor" (zemin `primary.light`, metin `primary.dark`,
  1px `primary.border`). Tasarımdaki "Tamamlandı" ve "Eksik ölçü var"
  durumları **çizilmez** — ikisi de kilitleme ve eksik-ölçü türetmesine bağlı,
  ikisi de bu contract'ın dışında.
- Hiç sipariş yoksa: tablo yerine "Bu müşterinin siparişi yok." + kesikli
  "+ Yeni Sipariş".

### 7b-2. Tur 1b-d — PM cihaz doğrulamasında çıkanlar (2026-09-15, `ba9bfd0` sonrası)

**Doğrulananlar:** uygulama müşteri listesiyle açılıyor · rail tepesi "YP" +
"Yıldırım Perde", "Ölçüm" yok · yalnız adla kayıt doğrudan detaya gidiyor ·
detayda geri düğmesi, avatar, Telefon/Adres "—", ⋮ menüsü, "+ Yeni Sipariş" yok,
boş sipariş metni · ⋮ → "Bilgileri Düzenle" → kutu "Müşteriyi Düzenle" başlığıyla,
ad dolu, klavye açık · "Kapat" tek dokunuşta kutuyu ve klavyeyi kapatıyor ·
**donanım geri tuşu detaydan listeye dönüyor, listede uygulamadan çıkıyor**
(Tur 0'dan yarım kalan kriter kapandı) · `perdeapp://measurement` açılıyor.

**Kabul edilen dev kararları:** rail'in `app/customers/_layout.tsx` içindeki
`CustomersShell`'e taşınması (kalıcı arayüz layout'ta yaşar, ekran geçişinde
yeniden kurulmaz — vault'un yönlendirme kuralı) · bilgi kartı menüsü için ayrı
`CustomerInfoMenu`, konum hesabı `computeRoomMenuPosition`'dan yeniden kullanılıyor
(üçüncü ⋮ menüsünde ortak `AnchoredMenu`'ye çıkar) · Konum için `geo:` şeması ·
bulunamayan müşteri durumu.

**Düzeltmeler:**

1. **ÇÖKME — müşteri kutusunda metin girerken uygulama kapanıyor.** Yeni Müşteri
   kutusunda Ad yazıldı, Telefon alanına geçilip yazıldı, Adres alanına geçilip
   yazılırken süreç öldü. `logcat`:
   `FATAL EXCEPTION: main — java.lang.NullPointerException at
   com.facebook.react.fabric.StateWrapperImpl.updateStateImpl (Native Method)
   ← StateWrapperImpl.updateState ← ReactTextInputTextWatcher.onTextChanged ←
   … BaseInputConnection.commitText`. Yani klavyeden gelen metin, Fabric
   durum sarmalayıcısı artık olmayan bir `EditText`'e işleniyor — alan yeniden
   kuruluyor (unmount/remount, değişen `key`, koşullu render, kutunun
   `Keyboard` aboneliğiyle değişen yerleşimi vb.) ve klavye eski bağlantıya
   yazıyor. Metin `adb input text` ile hızlı gönderildi; gerçek parmakla da
   olup olmadığı bilinmiyor ama **çökme kabul edilemez**. Yalnız adla kayıt
   (tek alan) çökmüyor. Tur 1b bu kutuya alanları dolduran bir `useEffect`
   ekledi; Tur 1a-d'ye (`9ac84e6`) göre mi yeni yoksa baştan mı var, dev
   **önce yeniden üretsin ve hangi commit'le başladığını bulsun**, sonra kök
   nedeni düzeltsin.
2. **Türkçe büyük harf hatası.** Detaydaki başlık **"SIPARIŞLER · 0"** çiziliyor;
   doğrusu **"SİPARİŞLER · 0"**. Büyük harfe çevirme Türkçe `i → İ` kuralını
   bilmiyor. Tur 1a'daki "AD / TELEFON / ADRES" etiketlerinde `i` olmadığı için
   görünmemişti. Kök nedenden çözülür: bütün büyük harf etiketleri tek yerden
   geçsin (`toLocaleUpperCase('tr-TR')` ya da metnin baştan doğru yazılması);
   kodda başka bir büyük harf dönüşümü varsa o da düzeltilir. Saf fonksiyonsa
   testli ("Siparişler" → "SİPARİŞLER", "ısı" → "ISI").
3. **Ara / Konum düğmeleri contract'taki yerde değil.** §7b: bilgi kartında
   "sağda iki düğme, yükseklik 56, iç boşluk 0/22" — şu an kartın altında, tüm
   genişliği kaplayan ayrı bir satır. Contract'a uyulur; dar ekranda alt satıra
   inmesi serbest (§7b "dar ekranda alt alta iner" kuralı).

**Çökme yüzünden doğrulanamayanlar (düzeltmeden sonra PM tarar):** telefonlu ve
adresli müşteri · Ara/Konum düğmelerinin etkin hâli ve açtığı uygulama ·
düzenleme kipinde kaydedip kartın güncellenmesi.

### 7b-3. Tur 1b-d2 — düzeltmeler sonrası PM doğrulaması (2026-09-15, `ec340cb` sonrası)

**Doğrulananlar (cihazda, ekran görüntüsü + arayüz ağacı):**
- **Çökme:** düzeltme (`3962914`, koşulsuz gecikmeli odağın kullanıcının geçtiği
  alanı ezmemesi) sonrası ~10 denemede `FATAL EXCEPTION` **yok**. Telefonlu ve
  adresli müşteri kaydediliyor, alanlardaki metin doğru yerde.
- **Türkçe büyük harf:** detayda "SİPARİŞLER · 0"; ölçü ekranında "GENİŞLİK
  PARÇALARI", "YÜKSEKLİKLER", "PERDELER", "İŞARETLER" doğru ve görsel olarak
  aynı boyutta — `AppText` `label` değişikliği ölçü ekranını bozmadı.
- **Ara** telefon uygulamasını, **Konum** Google Haritalar'ı açıyor; uygulamaya
  geri dönülüyor.
- **Düzenleyip kaydetme:** ad "Kazim" → "Kazim Bey", detay başlığı ve avatar
  ("KB") güncelleniyor.

**Kalan tek düzeltme:**

1. **Ara / Konum hâlâ sağda değil.** 2560x1600 (1280dp genişlik) tablette
   avatar + Telefon + Adres bloğu satırın tamamını kaplıyor, düğme grubu bu
   yüzden **alt satıra, sola** kayıyor (ölçülen: Ara `[476..698]`, Konum
   `[719..940]` px, kartın solunda). §7b ve §7b-2/3: bu genişlikte düğmeler
   **aynı satırda, sağda** durur; alt satıra yalnız gerçekten sığmayan dar
   ekranda iner. ⋮ yerinde kalır. Kök neden büyük ihtimalle bilgi bloğunun
   sınırsız büyümesi (`flex-1` ya da genişlik kısıtı yok) — **önce ölç**,
   `flex-wrap`'e güvenip geçme; tek kart ızgarasındaki (`computeCardWidth`)
   gibi gerekirse genişlik ölçülüp hesaplanır.

**İzlenecek, madde açılmadı:** Yeni Müşteri kutusu **iki kez** alanlar arasında
hızlı geçip `adb input text` ile yazılırken kendiliğinden kapandı (klavye de
kapandı, liste göründü, girilen veri gitti, çökme yok). Sonraki ~8 kontrollü
denemede (tek harf, boşluk, gerçek kelime, Telefon→Adres klavye değişimi)
**yeniden üretilemedi**; kodda klavye olayından kutuyu kapatan bir yol da yok.
Ölçüm aracının (uiautomator) zaman zaman kutu açıkken "alan yok" döndürdüğü de
görüldü. Gerçek parmakla görülürse madde açılır.

### 7b-4. Tur 1b-d2 kapanışı — Tur 1b KAPANDI (2026-09-16, `9c71152`)

**Kök neden, ölçüyle doğrulandı.** §7b-3'ün tahmini ("bilgi bloğunun
sınırsız büyümesi") tuttu. Sütunlar `flexBasis 160/220` + `flexGrow 1/1.4`
ile tanımlıydı; genişliği **belirsiz** bir kapsayıcı içinde `flexGrow`
basis'i aşıp satırın tamamını yiyordu. `uiautomator` (2560x1600, 1280dp):
Telefon sütunu **424.5dp** (basis 160), Adres sütunu **517dp** (basis 220)
ve sağ kenarı **1280dp** — yani ⋮ düğmesinin altından taşıyordu. Blok satırı
doldurunca `flex-wrap` düğme grubunu alt satıra, sola atıyordu. Yan bulgu:
sütun oranı da bozuktu (517/424.5 = **1.22**, oysa §7b "1fr · 1.4fr" diyor)
— yerleşim hatası oranı da yiyormuş.

`computeCardWidth`in çözdüğü hatanın (§7a-4 madde 2) aynı ailesi:
**`flexGrow`un satırı doldurması**. Aynı aile içinde ikinci kez çıktı; bu
contract'ta bundan sonra "flex ne yaparsa" ile yetinilmez, genişlik ölçülür.

**Doğrulanan ölçüler (dp, 1280dp cihaz).** Telefon 254 · Adres 351.5 (oran
**1.384 ≈ 1.4** ✓) · Ara 954..1065 · Konum 1075.5..1186 — ikisi de
y 112.5..168.5, yani **etiket satırıyla aynı hizada** ve yükseklik **56**
(§7b) · grup genişliği 232 · ⋮ 1196.5..1240.5 (44x44) hemen sağında.
Kart bir satır kısaldı ("SİPARİŞLER" başlığı y 295.5 → 218.5).

**Genişlik taraması.** Yan yana: 1280 · 1060 · 1050dp. Yığılmış (düğmeler
alt satırda, tam genişlik): 1040 · 1030 · 1020 · 1010 · 1000 · 950 · 900dp.
**Geçiş 1040-1050dp ekran arasında.** Yani ~1024dp yatay tabletler yığılmış
tarafta kalır — orada bilgi bloğuna taban genişliği (486dp = avatar 66 +
20 + 160 + 20 + 220) gerçekten kalmıyor, "gerçekten dar ekran" koşulu
sağlanıyor. Eşiği taşımak isteyen tek yeri değiştirir: `MIN_INFO_WIDTH`.

**Sınır durumları.** 58 karakterlik adres: sütun şişmiyor (351.5 sabit),
metin iki satıra sarıyor, düğmeler yerinde — kök nedenin asıl sınavı buydu,
eski kodda tam bu metin sütunu şişirirdi. Telefon/adres `null`: yerleşim
birebir aynı, düğmeler görünürde pasif (soluk kenarlık + soluk metin,
ekran görüntüsüyle bakıldı). "Ara" telefon uygulamasını açıyor.

**Regresyon (düzeltme çevre dosyalara dokundu, tarandı).** ⋮ menüsü aynı
konumda açılıyor (1047..1234.5 — anchor `minWidth/minHeight` yerine
`width/height` oldu, konum değişmedi) · "Bilgileri Düzenle" → adres
güncelleme → kart yenileniyor · "SİPARİŞLER · 0" Türkçe büyük harfi duruyor
· geri tuşu detaydan listeye dönüyor · `perdeapp://measurement` açılıyor,
oda ekleniyor, "Ölçü alınıyor · Oda 1" doğru. 294 test geçiyor (+10 yeni),
`tsc` temiz.

**Kabul edilen dev kararları:**
- `customerInfoLayout.ts` — saf, testli `shouldStackCustomerActions` +
  yerleşim sabitleri. `MIN_INFO_WIDTH` elle yazılmış sayı değil, avatar ve
  sütun sabitlerinden **türetiliyor**. Ölçülmemiş genişlikte (`0`) yan yana
  varsayılıyor (hedef geniş tablet; ilk karede yığıp sonra atlamamak için).
- `CustomerActionButtons.tsx` — kart 180 satıra dayanmıştı ve iki düğme
  birbirinin kopyasıydı; tek `ActionButton`a alındı.
- Üst satırın iki ayrı boşluğu (`gap-6` + `gap-3`) tek `ROW_GAP`e indi;
  düğme yüksekliği yerel sabit yerine `TOUCH.buttonMax`tan geliyor.

**§7b-3'ün "izlenecek" maddesi açıklığa kavuştu — madde yine açılmadı.**
Kutunun kendiliğinden kapanması/verinin gitmesi yeniden üretildi ve nedeni
bulundu: **uzun bir metni `adb input text` ile tek seferde göndermek**
uygulamayı yeniden yüklüyor (`ReactNativeJS: Running "main"`, RAM deposu
sıfırlanıyor). Aynı metin parça parça yazılınca **0** yeniden yükleme;
yerel çökme, ANR ya da JS hatası yok. Ölçüm aracı davranışı — PM'in
şüphesini doğruluyor. Gerçek parmakla görülürse madde açılır.

> **Bu doğrulamanın sınırı, açıkça:** ölçüm ve regresyon taraması düzeltmeyi
> yazan oturumda yapıldı, ayrı bir PM taraması değil. Sahibi kendi
> gözüyle bakmak isterse kapanış geri alınabilir; Tur 1c bu kapanışın
> üstüne kuruluyor.

### 7c. Yeni sipariş (Tur 1)

"+ Yeni Sipariş" **hiçbir şey sormaz** (FAZ0 §7b refleksi): siparişi anında
oluşturur, `orderDate` bugündür, `number` en büyük + 1, `mode` `'detailed'`,
`status` `'draft'`, diğer F1-4 alanları `null` doğar — ve **doğrudan ölçü
ekranını açar**. İlk oda eklendiğinde durum `'measuring'` olur.

Mod seçimi ekranı Tur 2'de araya girer (§3).

### 7c-2. Tur 1c'ye girmeden çivilenenler (PM, 2026-09-16)

§7b/§7c'yi koda çevirirken dev'in **karar vermek zorunda kalacağı** ama
contract'ın sessiz kaldığı yerler. Sessiz bırakılırsa uydurulur (isterler
§7.5'in tam olarak uyardığı şey); burada kapatılıyor. Dördü de ucuz —
sahibi başka isterse tek satır değişir.

1. **Özet metnindeki ürün tipi sırası `ProductType`in bildirim sırasıdır**
   (`tul · fon · stor · plise · kornis · toplama`), alfabetik değil,
   pencereye eklenme sırası değil. Gerekçe: alfabetik sıra Türkçe
   sıralama kuralına girer (gereksiz), eklenme sırası aynı siparişi iki
   kez açınca farklı metin üretebilir. Bildirim sırası **belirlenimci** ve
   testlenebilir. Özet saf bir fonksiyondan çıkar, elle yazılmaz (§7b).

2. **Hiç pencere yokken özet sütunu `—` basar**, "Ölçü alınıyor" değil.
   §7b bu hâl için "Ölçü alınıyor" diyordu ama durum rozeti zaten
   `measuring`de "Ölçü alınıyor" yazıyor — aynı satırda aynı cümle iki
   kez görünürdü. `—` kartın boş telefon/adres gösterimiyle de tutarlı
   ("bilgi yok"). **§7b'nin o cümlesi bununla değişti.**

3. **Durum geri dönmez.** `draft → measuring` ilk oda eklenince olur
   (§7c); odaların hepsi silinse bile sipariş `draft`a **dönmez**. Gerekçe:
   durum "bu siparişe ölçü için gidildi mi" bilgisidir, oda sayısının
   türevi değil; geri döndürmek listede duruma göre sıralayan/filtreleyen
   her şeyi oynak yapardı. Tur 1'in iki durumu dışına çıkılmaz.

4. **Hiç sipariş yokken başlık satırında "Son sipariş …" çizilmez.**
   §7b başlık satırını "solda Siparişler · N, sağda Son sipariş GG.AA.YYYY"
   diye tarif ediyor; N=0 iken sağ taraf boş kalır (uydurma tarih ya da
   `—` basılmaz), solda "SİPARİŞLER · 0" tek başına durur. Bu hâl Tur 1b'de
   zaten cihazda böyle görünüyor, değişmiyor.

**Hâlâ dev kararı (ve öyle kalıyor):** müşteri/sipariş için ayrı store mu
aynı store mu (§6). Karar gerekçesiyle `TASK.md`'ye yazılır.

### 7c-3. Tur 1c-2 — PM cihaz doğrulaması (2026-09-16, `1894f12`)

**Ölçülen sütun genişlikleri (1280dp cihaz, `uiautomator`) — contract'la birebir:**
Sipariş **130** · Tarih **130** · Oda **130** · Özet **423.5** (kapsayıcıdan
hesaplanan) · Durum **190**. Yani §7b'nin `130 130 130 1fr 190` şeması aynen
uygulanmış, "Tutar" (170) çıkarılmış (§2/1). Satır iç boşluğu 18dp simetrik.

**Doğrulananlar:** "+ Yeni Sipariş" hem üst şeritte hem boş durumda · dokununca
hiçbir şey sormadan siparişi oluşturup ölçü ekranını açıyor · geri dönünce
tablo "Sipariş #1 · 16.09.2026 · 1 · 1 pencere · Taslak" · başlık "SİPARİŞLER
· 1" ve sağda "Son sipariş 16.09.2026" (sipariş varken çiziliyor, §7c-2/4'ün
öbür yüzü) · Türkçe büyük harf başlıklar doğru ("SİPARİŞ", "TARİH", "ÖZET") ·
özet saf fonksiyondan geliyor (ürün katmanı eklenmemiş siparişte "1 pencere",
uydurma yok) · sonsuz render döngüsü yok (logcat'te 0 kayıt). 326 test, `tsc`
temiz.

**Durum rozetinin "Taslak" kalması kusur DEĞİL:** oda eklenmesine rağmen
`measuring`e geçmiyor, çünkü o geçiş 1c-3'ün kutusu (§7c, §7c-2/3). Beklenen.

**Bir kusur — ve bu PM'in gözünden kaçtı, dev'in değil.**

1. **Müşteri listesindeki kart sipariş verisini göstermiyor.** Müşterinin
   1 siparişi varken kart hâlâ son sipariş tarihi yerine **"—"** ve rozette
   **"0 sipariş"** basıyor (ölçüldü). §7a bunu açıkça tarif ediyor: *"Sağda:
   son sipariş tarihi... altında sipariş sayısı rozeti... Müşterinin hiç
   siparişi yoksa tarih yerine '—', rozet '0 sipariş'"* — yani "—"/"0 sipariş"
   **yalnız siparişi olmayan müşterinin** hâli, varsayılan değil.

   Dev doğru davrandı: bu madde 1c-2'nin kutularında yoktu, kendi kararıyla
   kapsam genişletmedi ve raporunda bildirdi (`CustomerCard`ın kendi JSDoc'u
   da "sipariş verisi geldiğinde prop'a çevrilir" diye işaretliymiş).
   **Eksik benim:** 1c-2 kutularını §7b/§7c'den yazdım, §7a'nın kartını
   atladım. Tur **1c-2d** olarak açıldı.

   Hesap zaten var: `mostRecentOrderDate` ve sipariş sayısı 1c-2'de yazıldı
   ve testli — iş yalnız kartı besleyen prop'u bağlamak, yeni kural yok.

### 7c-4. Dev dersi — Zustand selector'ında yeni referans üretme

1c-2'de cihazda gerçek bir `Render Error` çıktı: `useMeasurementStore((state)
=> state.orders.filter(...))`. Zustand `useSyncExternalStore` üstüne kurulu;
`getSnapshot` her çağrıda **yeni bir dizi referansı** görünce React sonsuz
render döngüsüne girip "Maximum update depth exceeded" veriyor. Düzeltme:
selector **stabil** referans döner (`state.orders`), `filter`/`map` render
gövdesinde yapılır.

Bu genel bir kalıp hatası, bu ekrana özgü değil — sonraki turlarda sipariş/oda
listeleyen her selector için geçerli. Contract'a kural olarak yazılmadı ama
buraya not düşüldü ki tekrar yaşanmasın.

## 8. Ölçü ekranının sipariş bağlamına girmesi (F1-5)

Faz 0'da üst bar temsiliydi (G10d: sabit "Kazım Yıldırım" + "Ölçü alınıyor ·
oda"). Artık gerçek veriye bağlanır:

- Üst barın solunda **geri düğmesi** (48x48, §7b ile aynı) → müşteri detayına
  döner. Donanım geri tuşu da aynı işi yapar (§5).
- Başlık: **gerçek müşteri adı** 22 (G10g'de düzeltilen boyut korunur).
  Alt satır: "Sipariş #N · Ölçü alınıyor · <oda adı>".
- Sağ blokta "N ölçü eksik" hapı yerinde kalır (FAZ0 §7j).
- G10k'de "Siparişi Tamamla" için boş bırakılan yer **hâlâ boş kalır**;
  o düğme kilitleme/özet turuna ait, yer tutucu konmaz.
- Odalar artık siparişe bağlı: sipariş A'da eklenen oda, sipariş B'ye
  geçilince görünmez. Geri al / ileri al yığını (G10b: oda başına) sipariş
  değişince karışmaz — **testlenir**.
- Ölçü ekranına yalnız bir siparişten girilir; seçili sipariş yokken ekran
  açılmaz.

### 8b. Tur 1c-2d + 1c-3 PM doğrulaması — **TUR 1 KAPANDI** (2026-09-16, `38bab8e`, `a72e575`)

**Bitiş çizgisi (§3) cihazda yürütüldü ve geçti.** Soğuk açılış → müşteri
oluştur → "+ Yeni Sipariş" → ölçü ekranı o siparişin içinde açıldı → geri
düğmesiyle dönüldü → sipariş listede duruyor. 330 test, `tsc` temiz.

**Ölçülenler (1280dp):**
- Geri düğmesi **48x48dp** (`[17.5,9.5]-[65.5,57.5]`) — §7b/§8 ile birebir.
- Başlık **gerçek** müşteri adı. Kanıtı net: Faz 0'ın sabiti "Kazım Yıldırım"dı
  (Türkçe karakterli); ekranda yazdığım "Kazim Yildirim" çıkıyor — veri
  gerçekten bağlanmış, sabit ölmüş.
- Alt satır canlı: oda yokken "Sipariş #1 · Ölçü alınıyor", oda eklenince
  "Sipariş #1 · Ölçü alınıyor · Oda 1".
- "Siparişi Tamamla" yeri **boş** (§8 — yer tutucu konmamış). "N ölçü eksik"
  hapı yerinde.
- Durum geçişi cihazda: oda eklenince rozet "Taslak" → **"Ölçü alınıyor"**.
- Müşteri kartı (1c-2d): "16.09.2026" / **"2 sipariş"** — §7a'nın istediği hâl.

**Aynanın kaldırılması doğrulandı — yön tersine döndü.** `syncOrderRooms` gitti;
artık `orders` **kaynak**, `rooms` tek noktada `deriveRooms` ile **türetiliyor**
(kodda kalan üç `syncOrderRooms` geçişi yalnız "neden kalktı" açıklaması).
§6b'de yazdığım borç ödendi.

**En kritik regresyon — siparişler arası izolasyon ve geçmiş yığını — cihazda:**
#1'de oda var, #2 açıldı: **boş doğdu** (oda sızmadı) · #2'ye pencere eklendi
("2 ölçü eksik") · #1'e dönüldü: **hap yok**, pencere sızmamış · #1'e pencere
eklenip **Geri Al** yapıldı · #2'ye geçildi: #2'nin penceresi **bozulmamış** ·
#1'e dönüldü: geri alma korunmuş · **İleri Al**: pencere doğru geri geldi.
Ayna kalktıktan sonra bu davranışın bozulmaması bu turun asıl sınavıydı.

**`demoOrderContext.ts` gerçekten silindi** — dosya yok, kalan import yok;
"Kazım Yıldırım" sabiti de onunla gitti.

### 8c. Bilinçli sapma — `/measurement` route'u parametresiz (PM, 2026-09-16)

> **2026-10-08:** borç `KALICILIK_SQLITE_CONTRACT.md` §6b'de ödeniyor (`app/orders/[id]/measurement.tsx`).

Dev bunu kendi bildirdi, uydurma yapmadı; kayda geçiriyorum çünkü **vault'un
ZORUNLU bir kuralına** değiyor (`stack/frontend/component-organization.md`,
Routing & View Mimarisi): *"Her screen kendi param'ını okur"*, *"deep-link-safe:
ekran state'i navigasyondan türediği için deep link ya da yeniden açılış doğru
ekranı getirir; elle restore mantığı gerekmez."*

Bugünkü tasarım: `/measurement` parametre taşımıyor, hangi siparişi gösterdiği
store'daki `selectedOrderId`e bağlı; ekrana her zaman `createOrder`/`selectOrder`
çağrısından SONRA `push` ediliyor, seçili sipariş yoksa `/customers`e
yönlendiriliyor (§8'in "seçili sipariş yokken ekran açılmaz" kuralı, saf
`canOpenMeasurementScreen()` ile).

**Bugün kabul ediliyor:** veri RAM'de, kalıcılık yok, ekrana tek giriş yolu var,
koruma boş durumu doğru kapatıyor. Gerçek bir ihtiyaç doğmadan parametrik yola
geçmek spekülasyon olurdu (§2/4 refleksi).

**Ama borçtur ve ödeme tetiği bellidir: KALICILIK (SQLite) turu.** Kalıcılık
gelince "uygulamayı aç, ölçtüğün siparişin üstüne dön" gerçek bir ister olur;
parametresiz route o noktada tam olarak vault'un yasakladığı **elle restore
mantığını** yazdırır. O tur `/measurement`ı `app/orders/[id]/measurement.tsx`
(ya da eşdeğeri) hâline getirir ve ekran kendi param'ını okur.

**Yan etki, PM kendi yöntemini değiştirsin:** `perdeapp://measurement` derin
bağlantısı artık seçili sipariş yoksa müşteri listesine yönlendiriyor. Faz 0'dan
beri kullandığım duman testi yolu bu değildi; bundan sonra cihaz doğrulaması
**gerçek akıştan** (müşteri → sipariş → ölçü) yürütülür. Doğrusu da bu.

## 9. Açık sorular — dev karar VERMEZ, PM'e yönlendirir

1. **Adres zorunlu mu?** İsterler F1-1 "app seviyesinde zorunlu, DB nullable"
   diyor. Tur 1'de zorunlu tutulmuyor (§7a-3 gerekçesi: sahada hız). Teklif
   PDF'i adres basacağı için fiyat turunda yeniden sorulacak. Ustaya da
   sorulur: müşteriyi adres olmadan açar mısın?
2. **"Müşteri No" gerçek bir alan mı, temsili mi?** Tasarım `MŞ-0148` diye bir
   kod gösteriyor. Dükkanın gerçekten müşteri numarası var mı, yoksa tasarım
   aracının süsü mü bilinmiyor — **ustaya sorulacak**. Cevaba kadar çizilmez.
   Sipariş numarası (`#143`) da aynı aileden ama orada iş görüyor (usta
   "142 numaralı sipariş" diye konuşabilir), o yüzden tutuldu.
3. **Bir müşterinin aynı anda birden fazla açık siparişi olabilir mi?** Tur
   1'de engel konmuyor (liste zaten çoklu sipariş gösteriyor). Ustanın
   pratiğinde bir iş bitmeden yenisi açılıyor mu, sorulacak.
4. **Tablette yazdırma.** Ekran haritası yazdırmayı **web paneline** yazmış
   (*"Yazdırma tarayıcıda daha kolay, usta A4 yazıcı alacağını söylemişti"*).
   `expo-print` tablette de yazdırabiliyor. Tablette de istenip istenmediği
   PDF turunda karara bağlanacak.
5. **Müşteri silme.** F1-1 "CRUD" diyor, ekran haritası da düzenlemeyi
   listeliyor ama silmeden söz eden bir satır yok. Silmenin bedeli ağır:
   müşteri gidince siparişleri, odaları, ölçüleri gider. Veri modeli
   (isterler §5) `deleted` tombstone'u zaten öngörüyor, yani doğru cevap
   büyük ihtimalle **silme değil arşivleme**. Tur 1'de hiç konmadı.
   Ustaya sorulacak: yanlış açılan müşteriyi ne yapıyorsun?
6. **Hızlı Ölçü'nün veri modeli** (grup · göz · ortak yükseklik) Tur 2'nin
   contract ekinde tanımlanacak; isterler §5'te `pencere` altında karşılığı
   yok, yani model genişletmesi gerekiyor. Tur 1'de dokunulmaz.
   **→ Kapandı 2026-09-17: §10b.**

---

## 10. Tur 2 — Mod seçimi + Hızlı Ölçü (PM, 2026-09-17)

> **GEÇERSİZ — 2026-10-07.** Hızlı Ölçü ve mod seçimi sahibi kararıyla kalktı (dükkân görüşmesi). Kod `contracts/OLCU_MODELI_V2_CONTRACT.md` Tur A'da silinir. Bu bölüm "ne anlaşmıştık?" kaydı olarak duruyor. §11b'nin sırası da orada §8'de güncellendi: önce ölçü modeli v2, sonra SQLite.

> Sahibi 2026-09-17'de "önce Tur 2, perdeci demosu sonra" dedi. §3'ün Tur 2
> maddesi ve §9-6 bu bölümle açılıyor. Tasarım değerleri `Perde Sipariş
> Akışı.dc.html`in `isMode` ve `isQuick` bloklarından PM tarafından okundu
> (DesignSync, 2026-09-17). **Dev bu bölümdeki değerleri kullanır**, PDF'e
> bakıp değer çıkarmaz.

### 10a. Bu turda ne VAR, ne YOK

**Var:** mod seçimi ekranı · Hızlı Ölçü ekranı (gruplar, gözler, grup başına
ortak yükseklik, otomatik toplamlar, eksik ölçü sayısı) · siparişin `mode`
alanının gerçekten dolması · müşteri detayındaki sipariş tablosunun iki moda
göre doğru satır basması.

**Yok — ve neden:**

| Tasarımda var | Bu turda | Gerekçe |
|---|---|---|
| "Ürün ve Kumaş" kartı (Plise · Etoile–Diamond–109 · Kasa Antrasit Vidalı) | **çizilmez** | Kumaş kataloğu yok (§3). Ürün tipi grup başına mı sipariş başına mı bilinmiyor (§10k-2). Tahminle yazılırsa `OrderItem` modeli fiyat turunda yeniden yazılır. |
| m² · TL/m² · Tutar | **çizilmez** | §2/1: para yok. |
| "Toplam m² · elle gir" kutusu | **çizilmez** | m² fiyat satırının miktarıdır (`miktar × birim fiyat`), Ürün ve Kumaş kartıyla aynı turda gelir. İsterler §9-4 bu alanın usta testinde gözlenmesini istiyor — yani **usta testinden önce** gelecek, ama bu turda değil. Hesaplanmaz, **elle girilir** kuralı (tasarım-prompt "Düzeltme 1") o turda da geçerli. |
| "Siparişi Tamamla" düğmesi | **yeri boş kalır** | §8 ile aynı: sipariş özeti ekranı yok. |
| Başlıktaki "· Kış Bahçesi" | **çizilmez** | Sipariş adı diye bir alan F1-4'te yok (tarih, teslim, model no, not). Başlık yalnız "Hızlı Ölçü". |
| Mod ekranında "Sonradan değiştirebilirsin." | **çizilmez** | Mod değiştirme bu turda yok: odalı çizimi göz listesine (ya da tersine) çevirmenin kuralı tanımsız, tanımsız kural yazmak uydurmaktır (isterler §7.2 ruhu). Tutulmayan vaat ekranda yazmaz. Ustaya sorulacak (§10k-3). |
| Geri al / ileri al | **yok** | Tasarımın Hızlı Ölçü üst barında yok. Bu yüzden grup silme onaylıdır (§10f). |

### 10b. Veri modeli — ayrımlı birleşim (MİMARİ, KİLİTLİ)

Sipariş modu **oluşturulurken bir kez** seçilir ve değişmez (§10a). Değişmeyen
bir ayrım tipte temsil edilir, alan kontrolüyle değil: "odası olan hızlı
sipariş" ya da "grubu olan detaylı sipariş" **yazılamaz** olmalı.

```ts
type OrderMode = 'detailed' | 'quick';

interface OrderBase {
  id: string;
  customerId: string;
  number: number;
  status: OrderStatus;          // değişmedi: 'draft' | 'measuring'
  orderDate: string;
  deliveryDate: string | null;
  modelNo: string | null;
  note: string | null;
}

interface DetailedOrder extends OrderBase {
  mode: 'detailed';
  rooms: Room[];
}

interface QuickOrder extends OrderBase {
  mode: 'quick';
  groups: QuickGroup[];
}

type Order = DetailedOrder | QuickOrder;

/** Hızlı Ölçü grubu — kağıt 1'in "üst taraf" / "alt taraf"ı. */
interface QuickGroup {
  id: string;
  sortIndex: number;
  name: string;                 // "Grup 1" doğar, usta değiştirir ("Üst Taraf")
  commonHeight: Measurement;    // GRUP başına (tasarım-prompt Düzeltme 2: 128 / 85)
  panes: QuickPane[];
}

/** Göz — tek bir genişlik. */
interface QuickPane {
  id: string;
  sortIndex: number;
  width: Measurement;           // santim; null = "?"
}
```

**Neden birleşim, neden düz `groups` alanı değil.** Düz model (`Order`a
`groups` eklemek) daha az dosyaya dokunur ama her sipariş iki diziyi taşır;
hangisinin gerçek olduğu `mode` okunan her yerde yeniden kontrol edilir, biri
unutulunca detaylı siparişin boş `groups`u sessizce "0 göz" basar. Birleşimde
TypeScript `rooms`a erişmeden önce daraltmayı **zorunlu** kılar. Bedeli
bilinir: `rooms`a dokunan mevcut her yer (`updateSelectedOrderRooms`,
`deriveRooms`, `markOrderMeasuring`, `orderSummary`, `OrderTable`) daraltma
alır. Bu bedel bir kez ödenir; düz modelinki her yeni ekranda yeniden ödenirdi.

**Kurallar:**

- `null` semantiği aynen (CLAUDE.md kural 1). Göz yalnız bilinçli bir eylemle
  `null` olur (§10f seri girişte **Sil**).
- `sortIndex` silmeden sonra yeniden sıralanır, `Room`/`WidthSegment`teki
  mevcut `reindex` kalıbı.
- **Belge ↔ kod eşlemesi** FAZ0 §2b tablosuna PM tarafından işlendi
  (`grup` → `QuickGroup`, `goz` → `QuickPane`, `ortak_yukseklik` →
  `commonHeight`). Kafadan çevrilmez.

### 10c. Saf fonksiyonlar — `src/domain/quickMeasurement.ts`

Bütün kurallar burada ve **testli**. Store yalnız çağırır; ekran hiçbir hesabı
kendisi yapmaz.

1. **Grup adı:** `Grup N`, N = var olan `Grup <sayı>` adlarının en büyüğü + 1
   (FAZ0 §7b'nin `Oda N` kuralı: sayıdan değil en büyükten).
   `measurementStore.ts`teki `nextRoomName` **kopyalanmaz** — önek alan tek
   fonksiyona çevrilip `src/lib/`e taşınır, `Oda N` testleri aynen geçer
   (DRY: aynı kural iki yerde yazılmaz).
2. **Grup yeniden adlandırma:** boş/yalnız boşluk ad mevcut adı korur (§7b'nin
   oda kuralı; `normalizeOptionalText` zaten var).
3. **Grup toplamı:** gözlerin genişlik toplamı. **Herhangi bir göz `null` ise
   `null`**; gözsüz grup `null` (FAZ0 `totalWidth` sözleşmesi — eksik gözü
   atlayıp toplamak yanlış sayı basar). `totalWidth` aynı sözleşmeyi
   karşılıyorsa **yeniden kullanılır**, ikinci toplama yazılmaz.
4. **Toplam genişlik** (bütün gruplar): aynı kural, bütün gözler üzerinden.
5. **Göz adedi:** bütün gruplardaki göz sayısı, `null` gözler **dahil** (göz
   var, genişliği bilinmiyor).
6. **Eksik ölçü sayısı** (`roomMissing`in hızlı karşılığı): `null` genişlikli
   göz sayısı + gözü olan ve `commonHeight === null` olan grup sayısı.
   **Gözsüz grup 0 sayılır** — yeni açılmış boş grup "1 ölçü eksik" demez
   (`roomMissing`: penceresiz oda 0).
7. **Durum:** ilk göz eklenince `draft → measuring`. Grup eklemek, adını ya da
   yüksekliğini değiştirmek durumu **değiştirmez**. Geri dönmez (§7c-2/3) —
   bütün gözler silinse de `measuring` kalır.
8. **Sipariş özeti** (`orderSummary`): hızlı siparişte gözü yoksa `—`
   (§7c-2/2), varsa `N göz`. Detaylıda davranış **değişmez**. Tek fonksiyon
   `mode`a göre dallanır; iki ayrı özet fonksiyonu yazılmaz.

**Doğrulama verisi — tasarımın toplamları YANLIŞ.** Tasarımın kendi göz
değerleri: Üst Taraf 12 göz `58,5 52,5 55,5 58,5` ×3; Alt Taraf 11 göz
`62 58,5 58,5 55,5 52,5 58,5 62 58,5 55,5 58,5 62`. Tasarım bunlar için
`Σ 667,5` / `Σ 641,5` / `1.309 cm` yazıyor; doğrusu **675 / 642 / 1317**
(PM hesapladı). Testler doğru toplamı bekler. Tasarımdan sayı kopyalanmaz.

### 10d. Navigasyon — yeni ekranlar kendi parametresini okur

§8c'deki sapma (`/measurement` parametresiz) **kopyalanmaz**. Yeni iki ekran
vault'un ZORUNLU kuralına uyar (*"her screen kendi param'ını okur"*):

| Route | Dosya | Okuduğu | Geçersizse |
|---|---|---|---|
| `/new-order/[customerId]` | `app/new-order/[customerId].tsx` | müşteri | `Redirect` → `/customers` |
| `/quick-measurement/[orderId]` | `app/quick-measurement/[orderId].tsx` | sipariş | sipariş yoksa **ya da `mode !== 'quick'`** → `Redirect` → `/customers` |

İkisi de `app/customers/` **dışında**: tasarımda rail yalnız liste ve detayda
(`showRail: list || detail`), `CustomersShell` bu ekranları giydirmez.

Hızlı Ölçü store eylemleri bu yüzden **`orderId`yi açıkça alır**
(`selectedOrderId`e yaslanmaz). `/measurement`in koruması genişler: seçili
sipariş yoksa **ya da detaylı değilse** müşteri listesine yönlendirir
(`canOpenMeasurementScreen` sipariş nesnesini alacak şekilde değişir, testi
genişler).

**Akış:**

1. Müşteri detay → "+ Yeni Sipariş" → `router.push('/new-order/<id>')`.
   **Sipariş burada OLUŞMAZ.**
2. Mod ekranında karta dokunulur → `createOrder(customerId, mode)` →
   `router.replace(...)`: detaylıysa `/measurement` (bugünkü gibi
   `selectedOrderId` kurulur), hızlıysa `/quick-measurement/<orderId>`.
   `replace` şart: ölçü ekranından geri dönülünce **mod ekranına değil müşteri
   detayına** düşülür.
3. Mod ekranından geri → müşteri detay, **hiçbir sipariş oluşmamış**.
   Gerekçe: sipariş mod ekranına girerken oluşsaydı, vazgeçen usta listede boş
   bir "#N Taslak" bırakırdı.
4. Sipariş tablosunda satıra dokunmak moda göre dallanır: detaylı →
   `selectOrder` + `/measurement` (bugünkü), hızlı →
   `/quick-measurement/<orderId>`.

### 10e. Mod seçimi ekranı

Tasarım `isMode` bloğu. Rail yok.

- **Üst bar** (yükseklik 76, beyaz, alt kenar 1 `#D6DCDE`, yatay iç boşluk 24,
  aralık 14): geri düğmesi 48x48 (§7b ile aynı bileşen) · başlık "Yeni Sipariş"
  22/700 · alt satır 13,5/600 `#6C7B7D`: **"<müşteri adı> · Sipariş #<N>"**,
  N = `nextOrderNumber(orders)` — henüz oluşmamış siparişin numarasının
  önizlemesi; oluşturulunca aynı numara çıkar.
- **Gövde** yatay ve dikey ortalı, aralık 26, iç boşluk 40:
  - "Ölçüyü nasıl alacaksın?" 28/700, harf aralığı −0,01em.
  - Altındaki açıklama satırı **yok** (§10a).
  - İki kart yan yana, aralık 24.
- **Kart:** genişlik tasarımda 400 (1366 çerçevede) — **kapsayıcıdan ölçülerek**
  hesaplanır; iki kart + aralık + iç boşluk sığmıyorsa kart daralır (§7b-4
  kuralı: genişlik `flexGrow`a bırakılmaz, ölçülür; testli saf fonksiyon).
  Beyaz · köşe 18 · iç boşluk 18 · aralık 10 · kenar 1,5 `#DFE5E6`.
  - **Görsel alanı:** yükseklik 186, köşe 12, zemin `#F8FAFA`, kenar 1 `#E3E9E9`,
    20'lik ızgara çizgileri `#EDF2F2`. Ortasında 250x120 temsili şekil kutusu:
    - **Detaylı:** üç dikdörtgen — (12,10) 130x96 kenar 2 `#14201F` beyaz ·
      (150,26) 88x80 kenar 2 `#55686A` beyaz · (44,36) 66x44 kenar 2 `#0E7C73`
      zemin `#EAF4F3`.
    - **Hızlı:** üç şerit — x 14, y 14 / 50 / 86, 222x26, köşe 6; ilki zemin
      `#EAF4F3` kenar 1 `#BCDCD8`, diğer ikisi zemin `#F1F4F4` kenar 1 `#DFE5E6`.
    - Statik süs. Şekiller kutuya göre, kutu kart genişliğine göre oranla
      ölçeklenir (kart daralınca taşmaz). `View` yeter, Skia gerekmez.
  - Başlık 24/700: **"Detaylı Ölçü"** / **"Hızlı Ölçü"**.
  - Açıklama 16,5, satır yüksekliği 1,35, `#6C7B7D`:
    - Detaylı: "Oda oda gez, her pencerenin çizimini ve ölçüsünü al. Perde, kumaş ve işaretler pencereye bağlanır."
    - Hızlı: "Çok gözlü işler için çizimsiz liste. Ortak yükseklik bir kez, genişlikler alt alta."
  - Düğme: üst boşluk 6, yükseklik 54, köşe 12, zemin `#0E7C73`, beyaz 17/700,
    alt gölge `0 2 0 #0B5D56`, metin **"Bu mod ile başla"**.
- **Dokunma:** kartın tamamı tek dokunma hedefi; **tek dokunuş** siparişi
  oluşturur ve geçer. Tasarımdaki "önce seç, sonra başla" iki adımı ve
  seçili/seçilmemiş görsel ayrımı **yok** — sahada bir dokunuş fazlası,
  karşılığında bir şey vermiyor. İki kart aynı stilde.
- **Çift dokunma iki sipariş oluşturmaz.** Nasıl önleneceği dev kararı
  (gerekçe TASK.md'ye), ama testlenir ya da cihazda hızlı çift dokunmayla
  gösterilir.

### 10f. Hızlı Ölçü ekranı

Tasarım `isQuick` bloğu. Rail yok.

**Üst bar** (mod ekranıyla aynı ölçüler): geri düğmesi → `router.back()`
(müşteri detaya düşer, §10d/2) · başlık **"Hızlı Ölçü"** 22/700 · alt satır
"<müşteri adı> · Sipariş #N" · **sağda** eksik ölçü hapı — detaylı ekrandaki
"N ölçü eksik" hapının **aynı bileşeni**, sayı §10c/6'dan; 0 iken çizilmez.
"Siparişi Tamamla"nın yeri boş (§10a).

**Gövde:** solda kaydırılabilir sütun (`flex-1`; iç boşluk üst/alt 18, sol 24,
sağ 20; aralık 14) · sağda Otomatik Hesap paneli.

**Grup kartı** (beyaz, kenar 1 `#E3E9E9`, köşe 14, iç boşluk üst 14 · yan 18 ·
alt 16, aralık 10):

- **Başlık satırı**, iki uç:
  - Sol (aralık 10): grup adı 19/700 · göz etiketi 13/700 `#0B5D56`, zemin
    `#EAF4F3`, köşe 6, iç boşluk 3/9, metin **"N göz"** · **⋮ düğmesi** (48x48
    dokunma alanı, oda satırındaki ⋮ ile aynı). Tasarımdaki kalem simgesi
    yerine ⋮ — oda satırının G10k kalıbı: "Adını Değiştir" ve "Grubu Sil" aynı
    menüde. Kalem yalnız yeniden adlandırmayı söylüyor, silmenin tasarımda
    yeri yok.
  - Sağ (aralık 12): **"Σ <değer> cm"** 20/600 `#6C7B7D` (`null` → "Σ ? cm") ·
    **ortak yükseklik kutusu**: yükseklik 48, kenar 2 `#0E7C73`, zemin `#EAF4F3`,
    köşe 10, yatay iç boşluk 14, aralık 10 — "Ortak yükseklik" 13,5/700
    `#0B5D56` · değer 26/700 `#0B5D56` (Semi Condensed) · "cm" 13,5/700.
    Değer `null` ise `?`, detaylı ekranın eksik ölçü tonunda (`chipColors`teki
    mevcut token — yeni renk uydurulmaz).
- **Göz ızgarası:** hücre yüksekliği 52, köşe 10, aralık 8. Değer 24/600
  Semi Condensed, metin `formatMeasurement` ile — tasarımın "62,0" yazımı
  **kullanılmaz**; uygulamanın her yerindeki biçim "62".
  - Normal hücre: zemin `#F8FAFA`, kenar 1,5 `#CFD8D9`.
  - Tuş takımının açık olduğu hücre (seri girişte "+ Genişlik" hücresi):
    zemin `#EAF4F3`, kenar 2 `#0E7C73`, metin `#0B5D56`.
  - `null` hücre: `?`, eksik ölçü tonu.
  - Son hücre her zaman **"+ Genişlik"**: kenar 1,5 kesik `#9CBDB9`, zemin
    `#F1F8F7`, 15/700 `#0B5D56`.
  - **Sütun sayısı sabit 8 DEĞİL, ölçülür** (CLAUDE.md kural 7 + §7b-4 hata
    ailesi). Tasarımda 8 sütunluk hücre ≈ 113dp. Saf, testli fonksiyon:
    `columns = max(4, floor((w + 8) / (113 + 8)))`, hücre genişliği
    `(w − 8·(columns − 1)) / columns`; `w` = kartın ölçülen iç genişliği —
    kartın yatay iç boşluğu ve kenarı **açıkça düşülür** (§8b'deki 18dp dersi).
- **"+ Grup Ekle"** (grupların altında): yükseklik 52, köşe 12, kenar 1,5 kesik
  `#B9C4C5`, beyaz, 16/700 `#3A4C4D`. Yeni grup `Grup N`, yükseklik `null`,
  gözsüz; sütun yeni gruba kaydırılır.

**Yeni hızlı sipariş bir grupla doğar** ("Grup 1", yükseklik `null`, gözsüz).
Gerekçe: gruba ait olmayan göz yok; boş ekranda ilk dokunuş her zaman "+ Grup
Ekle" olurdu, karşılığı sıfır. Durum `draft` kalır (§10c/7).

**Otomatik Hesap paneli:** genişlik **320/1366 oranı, en az 260, en çok 360**
(`LAYOUT`a **ayrı adla** yeni bölge; `propertiesPanel` ile aynı sayılar ama
başka ekranın bölgesi, biri değişince öteki değişmemeli). Beyaz, sol kenar 1
`#D6DCDE`, iç boşluk 18/20, aralık 12.
- "OTOMATİK HESAP" (mevcut `AppText` `label` varyantı).
- İki satır (iç boşluk 12/16, köşe 12, zemin `#F8FAFA`, kenar 1 `#E3E9E9`;
  etiket 15/700 `#6C7B7D`; değer 25/700 `#14201F` Semi Condensed):
  **"Göz adedi"** → "N adet" · **"Toplam genişlik"** → "<değer> cm" (`null` →
  "? cm"). Binlik ayraç yok (`formatMeasurement`; tasarımın "1.309"u
  kullanılmaz, uygulamanın öteki toplamlarıyla aynı biçim).

**Etkileşimler:**

1. **Ortak yüksekliğe dokun** → tuş takımı (FAZ0 §7f), alan etiketi "<grup adı>
   · Ortak yükseklik". Davranış detaylı ekranla **birebir**: boş Tamam korur,
   Sil `null` yapar, cm/m birimi, satır içi toplama.
2. **Göze dokun** → tuş takımı, alan etiketi "<grup adı> · Göz <sıra>". Aynı
   davranış. Seri yok — bu düzeltme işidir.
3. **"+ Genişlik"e dokun → SERİ GİRİŞ.** Hızlı Ölçü'nün var olma sebebi bu: 23
   göz için 23 kez "+ Genişlik" aratmak ekranı kağıttan yavaş yapar.
   - Tuş takımı **taslak** göz için açılır; veride henüz göz **yok**. Alan
     etiketi "<grup adı> · Göz <sonraki sıra>".
   - **Değer yazıp Tamam** → göz eklenir, tuş takımı **açık kalır**, girişi
     sıfırlanıp bir sonraki taslağa geçer (alan etiketi sırayı ilerletir).
   - **Hiçbir şey yazmadan Tamam** → tuş takımı kapanır, **göz eklenmez** (FAZ0
     §7f'nin "boş Tamam veriyi değiştirmez" kuralının taslak hâli).
   - **Sil** → **`null` genişlikli göz eklenir**, seri sürer. "Bu gözün
     ölçüsünü bilmiyorum" demenin yolu budur (F0-6: `?` bilinçli durum).
   - Arka perdeye / geri tuşuna dokunmak → kapanır, taslak eklenmez.
   - Seri boyunca tuş takımı **yer değiştirmez** (ilk açıldığı konumda kalır;
     her gözde zıplayan kutu yazmayı bozar). Kapattığı yer sorun çıkarırsa PM
     cihazda görür ve kuralı değiştirir — dev kafadan çözmez.
   - Bugünkü `onSubmit(value)` API'si "boş Tamam" ile "Sil"i ayırt
     etmeyebilir. Gerekiyorsa isteğe bağlı bir prop eklenir; **detaylı
     ekranın davranışı değişmez**, mevcut tuş takımı testleri aynen geçer.
4. **Göze uzun bas** → menü, tek satır **"Gözü Sil"** (tehlike tonu). Onaysız:
   tek sayıdır, zaten iki bilinçli eylem var (uzun bas + satır), yeniden yazmak
   iki saniye.
5. **Grup ⋮ → "Adını Değiştir"** → grup adı satır içi düzenlemeye girer (oda
   adının G10l kalıbı, mevcut `useInlineTextEdit`; boş ad korur).
6. **Grup ⋮ → "Grubu Sil"** → oda silmenin **iki adımlı onayı** aynen (G10k),
   metin: "<grup adı> ve içindeki <N> göz silinir. Geri alınamaz." Geri al yok
   (§10a), onay bu yüzden zorunlu. **Son grup da silinebilir**; grupsuz ekranda
   yalnız "+ Grup Ekle" kalır.

### 10g. Müşteri detay — sipariş tablosu

- **Oda sütunu:** detaylı → oda sayısı (bugünkü) · hızlı → **`—`**. Gruplar oda
  değildir; tasarımın örnek satırındaki "2 oda" gruplardan sayılmış, ustaya
  yanlış bilgi verir.
- **Özet sütunu:** §10c/8.
- **Durum rozeti:** değişmez.

### 10h. Bileşen yerleşimi — promosyon zorunlu

Vault `component-organization.md` "Ortak Component Promosyonu": bileşen
**ikinci bir ekranda** gerekince `src/components/shared/`e taşınır. Başka
ekranın `components/` klasöründen import **yazılmaz**.

- **`NumericKeypad`** (+ `keypadPosition`) → `src/components/shared/`.
- **Menü:** `RoomMenu` (2 satır) ve `CustomerInfoMenu` (1 satır) zaten aynı
  iskeletin iki kopyası; grup menüsü üçüncü, göz menüsü dördüncü olur.
  **Rule of Three aşıldı** → satır listesi prop'u alan tek `ActionMenu`
  (`src/components/shared/`), dört yer onu kullanır, iki eski dosya silinir.
  Konum fonksiyonu (`roomMenuPosition`) aynı adımda taşınıp adı genelleşir,
  testleri geçer.
- **Eksik ölçü hapı** ve **48x48 geri düğmesi** ikinci ekranda kullanılıyorsa
  aynı kural.
- Yeni ekranlar `src/screens/newOrder/` ve `src/screens/quickMeasurement/`,
  her biri `components/` alt klasörüyle. Ekran dosyası yalnız compose eder.

**Promosyon davranış değiştirmez** ve **ayrı commit**tir: önce taşıma, tsc +
jest yeşil, sonra yeni ekran. Tek commit'te hem taşıma hem yeni ekran olursa
bir regresyonun hangisinden geldiği bulunamaz.

### 10i. Store

- Siparişlerin tek sahibi `measurementStore` (§6b); hızlı sipariş eylemleri de
  orada, çünkü `orders` orada. Ayrı store siparişi iki yerde tutmak demek.
- **Ama dosya büyümez:** `measurementStore.ts` bugün ~900 satır. Eylem gövdeleri
  `quickMeasurement.ts`teki saf fonksiyonları çağıran birkaç satırdır. Bir
  `updateQuickOrder(orders, orderId, fn)` yardımcısı hızlı olmayan siparişte
  **hiçbir şey yapmaz**; detaylı eylemleri de seçili sipariş hızlıysa no-op.
  İki yön testlenir.
- `createOrder(customerId, mode)`: detaylı → `DetailedOrder` (`rooms: []`),
  `selectedOrderId` kurulur (bugünkü) · hızlı → `QuickOrder` (`groups:
  [Grup 1]`), `selectedOrderId` **kurulmaz** (ekran param'dan okur).
- §7c-4 dersi: selector içinde `.filter()`/`.find()` ile yeni referans üretme.
  Hızlı ekran `state.orders`ı okur, siparişi render gövdesinde bulur.

### 10j. Bitiş çizgisi (PM cihazda yürütür)

1. Müşteri → "+ Yeni Sipariş" → mod ekranında "Sipariş #N" doğru → **geri** →
   sipariş tablosunda yeni satır **yok**.
2. Tekrar → **Hızlı Ölçü** → ekran "Grup 1" ile açılır, hap yok.
3. Grup 1 → "Üst Taraf"; ortak yükseklik 128; "+ Genişlik" ile **tuş takımı
   kapanmadan** 12 göz (§10c verisi) → "12 göz", "Σ 675 cm".
4. "+ Grup Ekle" → "Alt Taraf", yükseklik 85, 11 göz → panel "23 adet",
   "1317 cm".
5. Seride bir kez **Sil** → `?` göz eklenir, hap "1 ölçü eksik", Σ ve toplam
   `?`; o göze dokunup değer yazınca hap kaybolur, toplamlar döner.
6. Seriyi boş Tamam ile bitir → fazladan göz yok.
7. Bir göze uzun basıp sil → sayı ve toplam düşer.
8. Geri → tablo: Oda `—`, özet "23 göz", "Ölçü alınıyor". Satıra dokun →
   veriler aynen duruyor.
9. **Regresyon:** aynı müşteride "Detaylı Ölçü" → oda + pencere eklenir → geri →
   iki sipariş alt alta, detaylı satır bugünkü gibi; iki ekran birbirinin
   verisini görmüyor. Detaylı siparişte geri al / ileri al çalışıyor.
10. `perdeapp://quick-measurement/<detaylı siparişin id'si>` → müşteri listesi.

**Ölçüm kuralları §7b/§8b'deki gibi:** `uiautomator dump` ile, sabit
koordinatla dokunmadan, uzun metin parça parça.

### 10k. Ustaya sorulacaklar (Tur 2'den çıkan, §9'a ek)

1. **Kağıt 1'deki 37 m²:** brüt alan ~27 m² çıkıyor; pay/yuvarlama kuralı ne?
   (isterler §9-4. Cevap gelmese de m² alanı elle girilir.)
2. **Hızlı ölçüde ürün tipi** grup başına mı sipariş başına mı? Üst taraf
   plise, alt taraf stor olabilir mi?
3. **Detaylı başlayıp hızlıya geçmek** (ya da tersi) gerçekte oluyor mu?
   Oluyorsa veriye ne olmalı?
4. **Göz sırası** önemli mi (imalat föyünde soldan sağa mı basılır)?
   Sürükleyerek sıralama bu turda yok.

### 10l. Tur 2e — PM cihaz doğrulaması (2026-09-17, `552cbcf`, `abc6f83`)

**§10j'nin 10 adımı geçti** (`uiautomator` ile, 1280x800dp AVD): mod ekranından
geri → sipariş yok · hızlı sipariş "Grup 1" ile, hapsız · yükseklik 128 · seri
girişle 12 göz tuş takımı kapanmadan → "12 göz", **Σ 675** · ikinci grup
yükseklik 85, seride **Sil** → `?` göz, hap "1 ölçü eksik", Σ ve toplam `?` ·
`?` göz 58,5 yapılınca **Σ 642, toplam 1317, 23 adet**, hap kayboldu · boş Tamam
fazladan göz eklemedi · tuş takımı dışına dokunmak taslağı eklemeden kapattı ·
uzun bas → "Gözü Sil" → 580 / 1255 / 22 adet · geri → tablo `#1 · — · 22 göz ·
Ölçü alınıyor`, yeniden açılış veri korunmuş · "Grubu Sil" onayı metniyle
çıktı, Vazgeç grubu korudu · aynı müşteride detaylı #2 → oda + pencere, geri
al/ileri al çalışıyor, geri tuşu müşteri detayına döndü (mod ekranına değil),
iki satır karışmadı · `perdeapp://quick-measurement/<olmayan id>` → müşteri
listesi. Seri girişin `onSubmit`→`onClose` aynı tick yakalaması (dev kararı)
cihazda doğru ayırdı: değerli Tamam · boş Tamam · Sil · arka perde.

**Tur 2d-d — düzeltilecekler (dev):**

1. **Ekran zemini `page` (#DFE4E6) değil `canvas` (#EEF1F2).** Tasarımda
   `#DFE4E6` çerçevenin **dışındaki** sayfa rengi; iPad çerçevesinin kendi zemini
   `#EEF1F2`. Mod ekranı ve Hızlı Ölçü gövdesinde ölçüldü: `#DFE4E6`. **PM
   eksiği:** §10e/§10f gövde zeminini yazmamıştı, dev tokenlardan tahmin etti.
2. **Otomatik Hesap paneli tam boy değil.** Beyaz zemin ve sol kenar içeriğin
   bittiği yerde kesiliyor (panelin altı `#DFE4E6` ölçüldü). Tasarımda panel üst
   bardan ekranın altına uzanan bir sütun.
3. **Hesap satırlarında etiket ile değer yan yana olmalı** (§10f "iki satır" —
   tasarım `calcRow`: `display:flex; align-items:center; justify-content:
   space-between`). Şu an etiket üstte, değer altta; satır iki kat yüksek.
4. **Ortak yükseklik kutusundaki `?` eksik ölçü tonunda değil** (koyu basıyor;
   §10f: "`chipColors`teki mevcut token"). Aynı kural `null` göz hücresine de —
   ikisi de kontrol edilir.
5. **Seri girişte tuş takımı ızgarayı örtüyor — kural DEĞİŞTİ.** §10f/3 "ilk
   açıldığı konumda kalır" demişti ve PM'in cihazda bakacağı yazılıydı. Baktım:
   "+ Genişlik" ilk hücredeyken açılan kutu ikinci satırın dört hücresini
   örtüyor, usta son girdiği gözleri göremiyor. **Yeni kural (yalnız seri
   girişte):** kutu ekranın **sağ kenarına** yaslanır (kenar payı `keypadPosition`
   ile aynı 16), üstü üst barın hemen altında (76 + 16). Böylece kutu önce
   Otomatik Hesap panelini örter (seri sırasında zaten grup başlığındaki Σ ve
   "N göz" görünür), ızgaranın yalnız sağ ucuna taşar; hücreler soldan sağa
   dolduğu için yazılan göz çoğu zaman görünür kalır. Yer seri boyunca yine
   **sabit**. Tek göz ve yükseklik düzenlemesi bugünkü gibi alana göre konumlanır.
   Konum saf fonksiyon + test. PM tekrar ölçer; yetmezse bir sonraki adım
   ızgarayı kaydırmaktır, dev kendiliğinden başlamaz.
6. **Seri girişte "+ Genişlik" hücresi vurgulu stile geçmiyor** (§10f: tuş
   takımının açık olduğu hücre zemin `#EAF4F3`, kenar 2 `#0E7C73` düz). Seri
   sürerken hücre her göz eklenişinde yer değiştirdiği için vurgu **yeni
   konumdaki** "+ Genişlik"te durur.

**Tur 2'den gelmeyen, kayda geçen iki şey (bu turda düzeltilmez):**

- **Satır içi ad düzenlemede metin seçili gelmiyor ve yazılım klavyesi
  açılmıyor** — oda satırında da birebir aynı ölçüldü ("Oda 1" + yazı →
  "Oda 1Salon", `mInputShown=false`), yani grup adı §10f/5 gereği oda kalıbını
  doğru kopyalamış. Klavye gözlemi `adb` oturumuna özgü olabilir (Tur 1'deki
  "sabit koordinat/`adb input` gerçek parmak değil" dersi); gerçek dokunuşla
  cihazda ayrıca bakılacak. Seçili gelmeme gerçekse FAZ0 G10l'de kapanmış
  sanılan bir madde yeniden açılır — **ayrı madde**, Tur 2'nin kapanışını
  bekletmez.
- **Silme onaylarında düğme metni "GRUBU SIL" / "ODAYI SIL"** — Android sistem
  `Alert` düğmesi metni büyük harfe çevirirken Türkçe `i → İ` kuralını
  uygulamıyor. Oda silmede de var (Faz 0'dan). Ustaya gösterilen bir yazım
  hatası; `Alert` yerine uygulama içi onay ya da düğme metnini baştan büyük
  harfle vermek gibi bir çözüm ayrı iş olarak açılacak.

### 10m. Tur 2d-d dev brief — yarım çalışma ağacının devri (PM, 2026-09-19)

§10l'in altı maddesine 2026-09-18'de bir dev oturumu başladı ama **bitirmedi**.
Bu bölüm devir teslimdir: yeni oturum sıfırdan başlamaz, diskte duran işi
**devralır**. §10l kuralları aynen geçerli, burada değişen tek şey "nerede
kalındı".

**Başlangıç durumu (bu oturum açılırken doğrulandı):**

- `main` = `479f840`. Aşağıdakiler **commit edilmedi**, yalnız diskte:
  - değişen: `components/shared/keypadPosition.ts`, `quickMeasurement/components/`
    `{AddPaneCell, AutoCalcPanel, QuickGroupCard, QuickMeasurementTopBar,
    QuickPaneCell}.tsx`
  - yeni: `quickMeasurement/components/seriesKeypadPosition{.ts,.test.ts}`
- `npx jest` **415/415 geçiyor**.
- `npx tsc --noEmit` **temiz DEĞİL** — `QuickGroupCard.tsx:264` iki hata
  (TS2322 + TS7006). Bu bir tip kazası değil, **iş A'nın yarım kalmasının
  belirtisi**: `AddPaneCell.onPress` imzası §10l/5 gereği `(rect: Rect) => void`
  → `() => void` yapıldı, çağıran hâlâ eski imzayla `(rect) => ...` geçiyor.

**Devralınan işin madde madde durumu:**

| §10l | Durum |
|---|---|
| 1 — zemin `canvas` | **yapılmadı** |
| 2 — panel tam boy | bitti (`AutoCalcPanel` köküne `flex-1`) |
| 3 — hesap satırı yan yana | bitti (`flex-row items-center justify-between`) |
| 4 — `?` eksik ölçü tonu | **yarısı bitti**: göz hücresi (`QuickPaneCell`) tamam, **ortak yükseklik kutusu yapılmadı** |
| 5 — seride sabit tuş takımı | **yarım**: saf fonksiyon + 4 test yazıldı, `QuickGroupCard` bağlanmadı |
| 6 — "+ Genişlik" vurgusu | `active` prop duruyor, 5 bağlanınca doğrulanır |

#### İş A — §10l/5'i bağla (ÖNCE bu; tip hatasını da bu kapatır)

Yazılmış ve testi geçen `computeSeriesFieldRect(screenSize, topBarHeight, margin)`
kullanılmıyor. `QuickGroupCard`'da import, `useWindowDimensions`,
`QUICK_MEASUREMENT_TOP_BAR_HEIGHT` ve `SERIES_EDGE_MARGIN` **zaten duruyor** —
eksik olan tek şey `AddPaneCell.onPress`in artık ölçülmüş dikdörtgen değil,
bu fonksiyonun ürettiği sabit dikdörtgeni yazması (`QuickGroupCard.tsx:264`).
Ekran ölçüsü `NumericKeypad`in kendi kullandığı kaynaktan (`useWindowDimensions`)
gelmeli — kutuyu konumlandıran `computeKeypadPosition` aynı sayılarla çalışsın.

**Dokunma yasağı:** `NumericKeypad` ve `keypadPosition.computeKeypadPosition`
değişmez (`FIELD_GAP`in `export` olması dışında). Çözümün tamamı "ona verilen
`fieldRect` sahte" fikrinde; tek konum motoru hâlâ `computeKeypadPosition`.
Tek göz ve ortak yükseklik düzenlemesi **bugünkü gibi** kalır (gerçek ölçülen
dikdörtgen) — yalnız seri giriş sabit konuma geçer.

#### İş B — §10l/4'ün yapılmayan yarısı: ortak yükseklik kutusu

`QuickGroupCard.tsx:~230` hâlâ rengi `className` ile veriyor
(`text-eksik-text` / `text-primary-dark`). PM cihazda bunun **koyu bastığını**
ölçtü; kök neden `QuickPaneCell`in JSDoc'unda yazılı (varyantın kendi renk
sınıfı eleniyor değil, iki rakip renk sınıfı aynı anda yazılıyor). Aynı çözüm
uygulanır: renk inline `style` ile. Dosyaya eklenmiş ama **kullanılmayan**
`MISSING_TONE` / `FILLED_TONE` sabitleri tam bunun için duruyor.

#### İş C — §10l/1: gövde zemini `canvas`

`QuickMeasurementScreen.tsx:52` ve `NewOrderScreen.tsx:70` → `bg-page`
yerine `bg-canvas` (`#EEF1F2`, token zaten var).

**Kapsam çiti:** `MeasurementScreen.tsx:128` ve `CustomersShell.tsx:36` de
`bg-page` kullanıyor. **Dev bunlara DOKUNMAZ.** İkisi de cihazda doğrulanmış
ekranlar; aynı düzeltmenin onlara da gerekip gerekmediği PM'in ayrı ölçeceği
iş, dev kendiliğinden genellemez.

#### İş D — §10l/6: doğrula

A bitince "+ Genişlik" vurgusunun (`active`) çalışması beklenir; çalışmıyorsa
düzelt. Vurgu, seri sürerken **yeni konumdaki** "+ Genişlik" hücresinde durur.

#### Bitiş şartı (üçü birden)

1. `npx tsc --noEmit` **temiz**,
2. `npx jest` **tamamı geçiyor** (415 + yeni testler),
3. kullanılmayan import/sabit kalmadı (A ve B ikisi de bağlanınca kendiliğinden).

Sonra **dur ve PM'e dön** — cihaz doğrulaması PM'in işi, push da onun.
§10l/5'in notu geçerli: *"PM tekrar ölçer; yetmezse bir sonraki adım ızgarayı
kaydırmaktır, dev kendiliğinden başlamaz."*

#### Bu turda AÇILMAYACAK iki madde

§10l sonundaki ikisi (satır içi ad düzenlemede seçim/klavye · `Alert`
düğmesinde "GRUBU SIL" Türkçe büyük harf) **bu turda düzeltilmez**, kayıtlıdır.
TASK.md'ye yeni kutu açılmaz (scope creep, PM'in işi).

### 10n. Tur 2d-d — PM cihaz doğrulaması (2026-09-19, `9abda20`)

**Altı madde de geçti**, hepsi ölçülerek (1280x800dp AVD, `uiautomator dump`
ile sınır, ekran görüntüsünden piksel okunarak renk — göz kararı yok). Akış
gerçek yoldan yürütüldü: müşteri ekle → detay → "+ Yeni Sipariş" → mod ekranı
→ Hızlı Ölçü.

| §10l | Kriter | Ölçülen |
|---|---|---|
| 1 | gövde `canvas` | mod ekranı ve Hızlı Ölçü gövdesi **`#EEF1F2`** (eskiden `#DFE4E6`) |
| 2 | panel tam boy | beyaz zemin y=200'den y=1560'a kesintisiz (ekran 1600px) |
| 3 | hesap satırı yan yana | "Göz adedi ↔ 0 adet" tek satırda, etiket solda değer sağda |
| 4 | `?` eksik ölçü tonunda | ortak yükseklik `?` = **`#C97708`**, dolunca **`#0B5D56`**; `null` göz `?` = **`#C97708`**, dolu göz = **`#14201F`** |
| 5 | seride sabit tuş takımı | kutu **[1555,184][2528,1115]** — sağ pay 32px=**16dp**, üst 184px=**92dp** (76+16). **9 göz eklendikten sonra bire bir aynı** |
| 6 | "+ Genişlik" vurgusu | seri sürerken ikinci satıra kayan hücrede yeşil kesikli vurgu; kutu kapanınca vurgu kalktı |

**§10l/5'in asıl sınavı — ızgara görünür kaldı.** Kutu artık Otomatik Hesap
panelini örtüyor, ızgaranın yalnız sağ ucuna taşıyor: 9 göz girildiğinde ikinci
satırdaki son iki göz ve "+ Genişlik" açıkta kaldı. Contract'ın öngördüğü
davranış bu; **ızgarayı kaydırmaya gerek yok**, o adım açılmadı.

**Ayrım korundu (regresyon yok):** tek göz düzenlemesi kutuyu **[80,448]**'e
açtı — hücrenin soluna hizalı, hücre altı 432 + `FIELD_GAP` 16px = 448. Ortak
yükseklik kutusu **[1555,327]** — kendi alanının altında (311+16). İkisi de
gerçek ölçülen dikdörtgene göre konumlanıyor, sabit seri konumuna kaçmıyor.

**Akış regresyonu:** seri girişte değerli Tamam (9 göz, Σ 1620 = 9×180), **Sil**
→ `?` göz (10 göz, Σ `?`, "1 ölçü eksik" hapı), **boş Tamam** kapattı ve
fazladan göz eklemedi, ortak yükseklik 128 girildi, geri tuşu müşteri detayına
döndü, tablo satırı `#1 · 19.09.2026 · — · 10 göz · Ölçü alınıyor`, veri korundu.

**Kapsam çiti tuttu:** `MeasurementScreen` ve `CustomersShell` commit'te yok.
Müşteri listesi gövdesi `#F8FAFA` ölçüldü (`bg-page` iç bir yüzeyin altında
kalıyor) — **açık PM sorusu**, Tur 2'yi bekletmez: bu iki ekranda da zemin
tokeni `canvas` olmalı mı, ayrıca ölçülecek.

**Kayda geçen, düzeltilmeyen:** grup başlığındaki `Σ ? cm`in `?`i koyu tonda
(§10l/4 ortak yükseklik kutusu ile göz hücresini adlandırıyor, Σ'yı değil).
Ayrı madde; ustaya gösterilen bir tutarsızlık olup olmadığı PM kararı.

**Tur 2 kapandı.** Commit `9abda20` push edildi.

## 11. KOD DURDU — test kapısı (sahibi kararı, 2026-09-19)

Tur 2 kapandıktan sonra sahibi **kod yazmayı durdurdu**. Sıra CLAUDE.md §7n'nin
kapısında: sipariş akışı ekranları bitti, usta testi yapılacak. Sahibinin
kurduğu iki aşama:

1. **Sahibi perdeciden Android tableti ister**, bugüne kadar yapılan her şeyi
   **gerçek cihazda tek tek** kendisi sınar (emülatör değil).
2. Sonra **perdeciyle birlikte** akış baştan sona gezilir.

Test bitmeden aşağıdaki işlerin hiçbirine başlanmaz. Yeni tur açmak,
"küçük bir şey" eklemek dahil — testin amacı bugünkü hâli ölçmek.

### 11a. Testten ÖNCE çözülmesi gereken tek teknik iş

**Bugünkü derleme perdecinin tabletinde tek başına çalışmaz.** Uygulama bir
geliştirme derlemesi; JS'i Metro'dan (`localhost:8081`) çekiyor, yani
geliştirme makinesi ve aynı ağ şart. Dükkanda bu yoktur. `eas.json` da yok,
`package.json`da yalnız `start` ve `android` var.

Gereken: **kendi kendine yeten bir Android sürüm derlemesi** (JS paketi içinde
gömülü APK). Bu bir karar değil, bir hazırlık işi — testten önce yapılmalı ve
bir tura sayılmaz. (Aynı sorunun iOS karşılığı CLAUDE.md'de yazılı: iPad'de ilk
çalıştırma ücretli Apple hesabı + EAS bulut derlemesi ister.)

### 11b. Test bitince sıradaki kod işleri (öncelik sırası PM'in, değişebilir)

Sıralamanın gerekçesi: **ustanın cevapları bu listeyi yeniden dizebilir.** Liste
testten önce kilitlenmez.

1. **Kalıcılık — SQLite (F1-5'in kalan yarısı).** En önde, çünkü aynı zamanda
   §8c'deki mimari borcun **ödeme tetiği**: parametresiz `/measurement`
   route'u ("her screen kendi param'ını okur" kuralından bilinçli sapma)
   tam olarak bu turda gerçek ister hâline gelir. Borç büyümeden kapanır.
2. **Fiyat turu — m² + Sipariş Özeti (F1-7).** İçinde §9-4 var: m² **elle
   giriş** bırakılır, ustanın ne yazdığına bakılır (kural uydurma yasağı,
   isterler §7.5). Contract §3: "fiyat turuyla birlikte gelmesi doğru".
3. **F1-4 sipariş başlığı** (sipariş tarihi, teslim tarihi, model no, not) —
   tek başına bir tur etmez, 1 veya 2'ye iliştirilir.
4. **F1-6 kumaş kataloğu** — arama + "son kullanılanlar" zorunlu; ustanın
   hangi 15-20 kumaşı döndürdüğünü testte gözlemek bu turu doğrudan besler.
5. **F1-11 yedekleme** — isterler "ZORUNLU, atlanamaz" diyor (bulut yok, veri
   tek tablette). Kalıcılık geldikten sonra anlamlı.

Sonra: F1-8 kilit · F1-9 iki PDF · F1-10 arşiv arama.

### 11c. Testte cevap aranacak açık maddeler

**§9 + §10k'daki sorular** (adres zorunlu mu · "Müşteri No" gerçek mi süs mü ·
aynı anda birden fazla açık sipariş olur mu · tablette yazdırma · müşteri silme
mi arşivleme mi · şablon adlarının çizimdeki karşılığı · mod değiştirme kuralı)
tek oturumda sorulur.

**§10n'den kalan iki görsel madde** de gerçek cihazda bakılır:
`MeasurementScreen` + `CustomersShell` zemini `canvas` olmalı mı (müşteri
gövdesi `#F8FAFA` ölçüldü) · grup başlığındaki `Σ ? cm`in `?`i koyu tonda.

**"Hangi adım yavaşlattı" notu ekran ekran tutulur** (CLAUDE.md §7n).

## 12. Testten önce dev turu — alt güvenli alan + demo isimleri (PM, 2026-10-01)

Perdecinin tableti geldi, **§11a kapandı**: `assembleRelease` ile kendi kendine
yeten APK üretildi (`assets/index.android.bundle` gömülü, 3.2 MB), cihaza
kuruldu, Metro'suz ve ağsız açıldı. PM cihaz taramasında **bir sınıf hata**
çıktı; testten önce kapanmalı, çünkü ikisi dokunulabilir kontrol.

**Cihaz:** Samsung SM-X210 (Galaxy Tab A9+ Wi-Fi), Android 16, arm64-v8a.
Yatayda `app=1920x1200` px, yoğunluk 213 → **~1442 × 901 dp**, en-boy **1.60**.
Tasarım 1366 × 1024 dp / 1.33 varsayıyordu: **76 dp daha geniş, 123 dp daha
kısa**. Önceki tüm cihaz doğrulamaları 1280x800 dp AVD'de yapılmıştı.

### 12a. Kök neden — alt güvenli alan uygulanmıyor

`navigationBars` inset **`[0,1136][1920,1200]` = 64 px (30 dp), `visible=true`**.
Gezinme modu `0` (üç tuşlu), yani çubuk kalıcı — hareket çubuğu gibi
kaybolmuyor. `statusBars` `visible=false`, **üst tarafta sorun yok**.
`edgeToEdgeEnabled=true` olduğu için uygulama tüm alanı alıyor ve alt inset'i
kendisi uygulamak zorunda; uygulamıyor.

Ölçülenler (çubuk y=1136'da başlar):

| Yer | Sınır | Sonuç |
|---|---|---|
| `CustomerRail` "Yasin Usta" | `[23,1127][275,1151]` | 24 px altta |
| `CustomerRail` "Saha ekibi" | `[23,1153][275,1176]` | **tamamen** altta |
| "+ Oda Ekle" (oda listesi dibi) | `[121,1130][214,1163]` | **buton**, ~27 px altta |
| "SIĞDIR" (zoom kontrolleri) | `[1382,1126][1433,1148]` | **buton**, 22 px'in 12'si altta |

Son ikisi kritik: o bölgeye yapılan dokunuş uygulamaya değil **sisteme** gider,
yani "+ Oda Ekle" ve "Sığdır" kısmen tıklanamaz durumda.

**Temiz çıkanlar — dev bunlara dokunmaz:** sağ özellik paneli (kapsayıcı
`[1471,91][1920,1200]` dibe uzanıyor ama içerik y=802'de bitiyor, §10l/2'nin
istediği tam boy sütun korunmalı) · sayısal tuş takımı (`[~900,215]`–`[~1480,604]`,
çubuğun 530 px üstünde) · mod ekranı · şablon diyaloğu · müşteri formu sistem
klavyesi açıkken (ADRES `[682,457][1240,547]` tam görünür, Kaydet erişilebilir).

**İş:** alt inset uygulamada **tek yerden** uygulansın (kabuk/`SafeAreaView`
seviyesinde), üç noktaya ayrı ayrı `paddingBottom` serpiştirilmesin. Sağ
panelin zemini dibe uzanmaya devam etsin, yalnız **içeriği** inset kadar
yukarı çekilsin. Çözüm testiyle gelsin.

### 12b. Demo isimleri — sahibi kararı 2026-10-01

`src/screens/customers/components/CustomerRail.tsx`:

- `:8` `COMPANY_NAME = 'Yıldırım Perde'` → **dükkânın adı**
- `:98` `Yasin Usta` → **ustanın adı** (unvan yok, sahibi: adı yazılsın, "usta" diye yazılmasın)
- `:101` `Saha ekibi` — **şimdilik duruyor**, sahibi onaylarsa değişir
- Rozet baş harfleri `initialsFromName` ile türüyor, elle yazılmaz

**Bu bir özellik değil, üç sabit.** Firma/kullanıcı girişi ekranı **YAPILMAZ**:
CLAUDE.md §6 + isterler §4b (2026-09-15, kilitli) kaydı web'e, tablete yalnız
girişi veriyor; kimlik Faz 2'de hesaptan gelecek. Ayrıca Faz 0'da kalıcılık
olmadığı için girilen dükkan adı uygulama kapanınca uçar — demo için sabit
isimden kötü olur.

### 12c. Bitiş şartı

`npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor · **gerçek cihazda
(SM-X210) ölçülerek** doğrulandı: yukarıdaki dört öge çubuğun üstünde, "+ Oda
Ekle" ve "Sığdır" dokunuşu uygulamaya ulaşıyor, sağ panel zemini hâlâ dibe
uzanıyor, tuş takımı konumu değişmemiş. Sonra APK yeniden derlenir, PM akışı
tekrar yürür, push edilir.

### 12d. Taranmamış kalan

**Hızlı Ölçü ekranının dibi** (grup listesi altındaki "+ Grup Ekle", Otomatik
Hesap panelinin dibi) bu turda ölçülmedi — aynı kök nedenden etkilenmesi
muhtemel. Dev düzeltmeyi uygularken oraya da bakar; PM doğrulamada ölçer.

### 12e. PM cihaz doğrulaması (2026-10-01, `a89b65f`)

Gerçek cihazda (SM-X210, yeniden derlenmiş release APK), `uiautomator` ile
**ölçülerek** — ekran görüntüsünden göz kararı yok. Çubuk y=1136'da başlar.

| §12 maddesi | Ölçülen | Sonuç |
|---|---|---|
| Rail ustanın adı | `[23,1060][275,1084]` | çubuğa 52 px ✅ |
| Rail "Saha ekibi" | `[23,1086][275,1109]` | çubuğa 27 px ✅ |
| "+ Oda Ekle" **dokunma hedefi** | `[16,1046][320,1116]` | tamamı açıkta, 20 px ✅ |
| "SIĞDIR" **dokunma hedefi** | `[1373,1039][1442,1108]` | tamamı açıkta, 28 px ✅ |
| Sağ özellik paneli | `[1471,91][1920,1200]` | düzeltme öncesiyle **birebir aynı**, dibe uzanıyor ✅ |
| Otomatik Hesap paneli | `[1470,101][1920,1200]` | tam boy ✅ |
| Tuş takımı (detaylı) | tuşlar y=215–604 | çubuğa 530 px ✅ |
| Tuş takımı (hızlı, seri) | tuşlar y=316–705 | çubuğa 430 px ✅ |
| Demo isimleri | dükkân adı, rozet baş harfleri, ustanın adı | ✅ |

**İşlevsel kanıt (geometri değil):** eskiden ölü olan noktaya (`y=1105`)
dokunuldu → **"Oda 2" eklendi** (`Odalar · 2`). Buton yalnız görünür değil,
gerçekten çalışıyor.

### 12f. Kalan pürüz — "+ Grup Ekle" otomatik kaydırma sonrası (YENİ, düzeltilmedi)

Hızlı Ölçü'de arka arkaya grup eklenirken buton aşağı kayıyor: merkez
358 → 556 → 755 → 954 → **1152**. Beşincide merkez çubuğun **16 px altına**
düştü ve **o dokunuş hiçbir şey yapmadı** (tekrar ölçüldü, sınırlar değişmedi,
grup eklenmedi). Elle sona kaydırınca buton `[690,1062][783,1090]`e çıkıyor,
yani **erişilebilir** — kaydırma payı işini görüyor.

**Bu bir inset hatası DEĞİL.** Düzeltme öncesi buton kaydırılsa bile
temizlenemiyordu; şimdi temizleniyor. Kalan sorun, grup eklenince listenin
**yeni gruba** kaydırması (TASK.md'deki davranış) — bu, butonu kısmen çubuğun
altında bırakabiliyor. Çözümü otomatik kaydırmanın hedefini değiştirmek
(yeni gruba değil listenin sonuna), yani **ayrı bir karar**; §11'in kod
dondurma kuralı gereği şimdi yapılmadı.

**Ustaya bakılacak:** Hızlı Ölçü çok gözlü işler için; usta arka arkaya grup
eklerken bu pürüze takılıyor mu, yoksa fark etmiyor mu? Cevap, otomatik
kaydırmanın hedefini kendiliğinden belirler. Takılırsa düzeltme turu dar:
tek `scrollTo` hedefi.

## 13. §9-5 KAPANDI — müşteri/sipariş silme = arşivleme (sahibi onayı 2026-10-01)

Sahibi cihaz testinde fark etti: müşteri silinemiyor, müşteri detayındaki
siparişler de silinemiyor. §9-5 bu soruyu açık bırakmıştı; **karara bağlandı.**

**Dayanak uydurulmadı, veri modelinde yazılı** (`perde-app-veri-modeli-rls.md`):
`musteri` ve `olcum` tablolarında `deleted boolean not null default false`
— *"senkron: soft delete / tombstone"*. Gerekçe aynı belgede: *"silme **soft
delete** (`deleted=true`), hard delete senkronda görünmez olurdu."* Ayrıca
RLS'te *"silme sadece yönetici"*.

Yani hard delete bir tercih değil, **senkronla bağdaşmıyor**: tablette satır
gerçekten silinirse "bu silindi" bilgisi hiçbir yerde durmaz, diğer cihaz bir
sonraki `since`-based çekişte satırı geri doğurur.

**Kararlar:**

1. **Müşteride eylem "Sil" değil "Arşivle".** Kayıt gitmiyor, gizleniyor;
   tuşun adı bunu söylemeli. "Sil" yazıp arkada tombstone bırakmak kullanıcıya
   yalan söylemek olur ve ileride "arşivden çıkar" özelliği sihir gibi görünür.
2. **Tek eylem.** "Yanlış açtım" ve "işimiz bitti" ihtiyaçlarının ikisi de
   arşivlemeyle karşılanır. "Bu gerçekten silinsin" diye ikinci bir yol
   AÇILMAZ — arayüzü ve senkronu tek bir uç durum için ikiye katlar.
3. **Siparişte aynı mantık, bir fark:** kilitlenmemiş sipariş arşivlenebilir,
   **kilitli sipariş (F1-8) arşivlenemez** — imalat föyü ve sözleşme onun
   üstüne kurulu, ticari kayıttır.
4. **Onay metni ev stiline uyar** (iki adımlı, sonucu yazan — "Grubu Sil"
   deseni) **ama "Geri alınamaz" YAZMAZ**: arşivleme geri alınabilir, o cümle
   yanlış olur. Örnek: *"<ad> ve 2 siparişi arşivlenir. Listeden kalkar,
   kaydı durur."*
5. **Ne zaman:** Faz 0'da kalıcılık yok, RAM'de arşivlemenin anlamı yok.
   Bu iş **§11b/1 SQLite turunun** içinde yapılır — `deleted` kolonu zaten o
   turda şemaya giriyor. Karar şimdi verildi, kod o turda yazılır.

> **2026-10-08 güncellemesi:** arşivleme `deleted` kolonuna değil ayrı bir
> `archived_at` kolonuna oturuyor. §13a'daki cascade sorusu da orada kapandı
> (`KALICILIK_SQLITE_CONTRACT.md` §2/K5).

### 13a. Şemada boşluk — `siparis` tablosunda tombstone yok

`perde-app-veri-modeli-rls.md` `musteri` ve `olcum` için `deleted` tanımlıyor
ama **`siparis` tablosu o belgede HİÇ YOK** — sipariş kavramı bu contract'ın
işiyle sonradan geldi. SQLite şeması yazılırken `siparis`e de aynı alan
konmazsa müşteri arşivlendiğinde siparişleri ortada kalır. **Contract §2b
eşleme tablosunun işi**, SQLite turunda kapatılacak. Arşivlemenin çocuğa
yayılıp yayılmayacağı (cascade mi, tek satır + ebeveyn süzme mi) o turun
implementasyon kararı; ikisinin de savunması var, orada bağlanır.

### 13b. Ustaya kalan tek soru

**Kilitli siparişi iptal etmek isterse ne olmalı?** İsterlerde "iptal" diye bir
sipariş durumu YOK; uydurulmadı (CLAUDE.md §4, isterler §7.5). Ustaya
sorulacak: kilitlenmiş bir işten vazgeçildiğinde kayıtta ne olsun?

---

## 14. §9-1 KAPANDI — adres VE telefon zorunlu (sahibi kararı 2026-10-01)

Sahibi dükkânda gözledi: müşteri **önce dükkâna gelir**, "perde yaptırmak
istiyorum" der; perdeci adresi orada alır ve ölçü randevusu verir. Ölçüye
gitmeden önce müşteriyi **arar** ("evde misiniz, geliyorum"), sonra **konuma**
gider. Ara/Konum kısayolları zaten bu iki işi yapıyor (F1-1) ve perdeci bunları
açıkça istedi.

Yani §7a-3'ün gerekçesi ("usta sahada müşteriyi hızlı açıp adresi sonra
yazabilmeli") **gözleme dayanmıyordu**: müşteri kaydı sahada değil dükkânda
açılıyor. Gerekçe düştü, gevşetme kalkıyor.

**Kararlar:**

1. **Ad, telefon, adres — üçü de uygulama seviyesinde zorunlu.** Biri boşken
   Kaydet pasif (bugünkü `canSave` deseninin genişlemesi). Telefon isterlerde
   zorunlu değildi; bu karar onu da zorunlu yapar (isterler F1-1 güncellendi).
2. **Veri modelinde nullable kalır** (isterler F1-1 "DB nullable" çizgisi
   korunur). Zorunluluk bir giriş kuralıdır, saklama kuralı değil: içe
   aktarma, senkron, eski kayıt gibi yollar boş alanla gelebilir; bunlar
   reddedilmez, ekranda "eksik" görünür.
3. **Düzenlemede de aynı kural:** var olan kaydı telefonu ya da adresi
   boşaltarak kaydetmek mümkün olmaz.
4. **Telefon biçimi doğrulanmaz** (bugün olduğu gibi). Yalnız boş olamaz.
   Biçim kuralı uydurulmaz.

**Ne zaman:** kod durdu (§11). Dükkân testi bitince ilk dev turuna küçük bir
iş olarak iliştirilir (§11b/1 SQLite turu ya da öncesi). Testte perdeci bunun
tersini söylerse bu bölüm yeniden açılır; söylemezse kapandı.

## 15. Adres isteğe bağlı (sahibi kararı 2026-12-25, §14'ün adres kısmını değiştirir)

"Nasıl kullanılır" videosu çekilirken görüldü: adres boşken `Kaydet` pasif kalıyor
ve nedeni yazmıyor; yeni kaydolan firma burada takılır. Ad ve telefon zorunlu kalır.

1. Boş adres `null` saklanır; düzenlemede de boşaltılabilir.
2. Form etiketi "Adres (isteğe bağlı)", tablet ve panel aynı kuralı kullanır.
3. Montaj/ölçü öncesi unutulmasın diye müşteri kartında "—" yerine kehribar "Adres girilmedi" yazar; Konum pasif kalır.
