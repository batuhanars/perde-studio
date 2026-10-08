# Faz 0 Contract — Ölçü Ekranı

> **Bu dosya dev session'ın tek doğruluk kaynağıdır.** PM (Opus) yazar, dev (Sonnet) uygular.
> Contract dışına çıkma ihtiyacı doğarsa **kod yazmayı durdur, PM'e dön.** Sapma yapma.
> Çelişki sırası: bu contract → `knowledge/projects/perde-app/perde-app-teknik-isterler.md` → `design/dc/BULGULAR.md` → `design/dc/*.dc.html`.

## 0. Kapsam sınırı

Faz 0 **sadece Ölçü Ekranı**: F0-1 … F0-11. Listede olmayan hiçbir şey eklenmez.

**YAZILMAYACAK:** kalıcılık, giriş/auth, müşteri, sipariş, kumaş kataloğu, fiyat, PDF,
senkron, ayarlar, navigasyon (tek ekran var), `supabase-js`, analytics, tema geçişi.
Veri RAM'de durur, uygulama kapanınca gider. **Bu kasıtlı, eksiklik değil.**

Faz 0 bitince kod durur; ustayla kronometreli süre testi yapılır. Bu yüzden her karar
**sahada ayakta, kirli parmakla hız** ölçütüne göre verilir; görsel cila ikincil.

## 1. Kilitli mimari kararlar — tartışma yok

| Konu | Karar |
|---|---|
| Tuval | **Skia geometri çizer, sayılar üstte RN katmanı.** Pencere/parça/ürün geometrisi `<Canvas>` içinde; her ölçü sayısı üstte `pointerEvents="box-none"` bir `View` içinde mutlak konumlu `Pressable`. Sayıları Skia `Text` ile çizip hit-test elle yazmak **reddedildi.** |
| State | **Zustand**, `src/store/olcuStore.ts`. Ekran ve component `useState` ile domain verisi tutmaz. Ekran dosyası state yönetmez, sadece compose eder. |
| Stil | **NativeWind `className`**, `StyleSheet` değil. Renk/spacing **`tailwind.config.js` token'larından**; hex veya sabit sayı yazma. Kaçış kapısı yalnız runtime-hesaplı stil (ölçülen konum, oran) — orada inline `style` objesi serbest. |
| Ölçü ayrıştırma | **`parseNum` tek yol.** Kod tabanında başka `Number(...)` ile ölçü ayrıştırılmaz. |
| Ölçü birimi | Saklama **santim**. cm/mt geçişi yalnız giriş kolaylığı; girilen değer santime çevrilip saklanır. |
| Boş ölçü | **`null`**, `0` değil. Ekranda `?`. "Sil" tuşu alanı boşaltır. |
| Kimlik | `src/lib/id.ts` → `expo-crypto`'nun `randomUUID()`. `Math.random`, sayaç veya index-as-key yok. |
| Yerleşim | **Oran, piksel sabiti değil.** Ölçüler `src/theme/layout.ts`'ten gelir. |

## 2. Dosya yerleşimi

Yeni dosya açarken bu ağaca uy. Inline component yazma; ekrana özel component'lar
`screens/olcu/components/` altında **ayrı dosyalarda**. Birden fazla yerde kullanılan
primitive `src/components/ui/`.

```
src/
├── domain/
│   ├── types.ts          # VAR — dokunmadan önce oku, tip eklemek gerekirse PM'e sor
│   ├── olcu.ts           # VAR — parseNum, toplamGenislik, hesaplaTusGirisi
│   ├── olcu.test.ts      # VAR
│   └── sablon.ts         # G2: şablon tanımları (şablon -> parça sayısı/oranları)
├── store/
│   └── olcuStore.ts      # Zustand
├── lib/
│   └── id.ts             # yeniId()
├── theme/
│   └── layout.ts         # yerleşim oranları ve dokunma hedefi sabitleri
├── components/ui/
│   ├── AppText.tsx       # tipografi token'ı tek yerden
│   └── AppButton.tsx
└── screens/olcu/
    ├── OlcuScreen.tsx    # SADECE compose eder
    └── components/       # OdaListesi, Tuval, TusTakimi, OzellikPaneli, ...
```

## 2b. İsimlendirme — kod İngilizce (sahibi kararı 2026-09-10)

Kural `CLAUDE.md` "İsimlendirme dili" bölümünde. Kod baştan sona İngilizce; tek istisna
`ProductType` değerleri (ustanın esnaf terimleri, ASCII Türkçe kalır). Kullanıcıya görünen
metinler tam Türkçe kalır — bu bir çeviri işi değil, **kod kimliklerinin** dili.

### Belge ↔ kod eşlemesi

İsterler §5 ve `perde-app-veri-modeli-rls.md` Türkçe tanımlıyor; kod İngilizce. Faz 1'de
SQLite şeması yazılırken **kafadan çevirme, buradan bak.** Yeni bir alan eklenirse önce
bu tabloya eklenir.

| Belge (isterler §5) | Kod |
|---|---|
| `oda` | `Room` |
| `pencere` | `Window` |
| `genislik_parcasi` | `WidthSegment` |
| `yukseklik_noktasi` | `HeightPoint` |
| `isaret` | `Mark` |
| `urun_katmani` | `ProductLayer` |
| `sablon_tipi` | `templateType` |
| `genislik` | `width` |
| `yukseklik` | `height` |
| `sira` | `sortIndex` — **`order` DEĞİL**: Faz 1'de `Order` (sipariş) tipi geliyor, aynı kod tabanında `Order` tipi ve `order` alanı karışır |
| `kod` (oda adı) | `name` |
| `parca_ref` | `segmentId` |
| `konum_ref` | `position` |
| *(Faz 1)* `musteri` · `siparis` · `kumas` · `siparis_kalemi` | `Customer` · `Order` · `Fabric` · `OrderItem` |
| *(Faz 1, Sipariş Akışı §10b)* Hızlı Ölçü: `grup` · `goz` · `ortak_yukseklik` | `QuickGroup` · `QuickPane` · `commonHeight` |
| *(SQLite, 2026-10-08)* tablo ve kolon adları | **`contracts/KALICILIK_SQLITE_CONTRACT.md` §3 ve §3a** (snake_case, çoğul tablo; `siparis` → `orders`) |

### Enum değerleri

```ts
type TemplateType = 'straight' | 'balconyDoor' | 'stepped' | 'corner' | 'blank';
type MarkType     = 'curve' | 'notch' | 'radiatorGap' | 'sill';
type ProductType  = 'tul' | 'fon' | 'stor' | 'plise' | 'kornis' | 'toplama'; // ISTISNA
```

`ProductType` neden çevrilmiyor: bunlar genel kelime değil esnaf terimi. `fon` için "drape"
mi "curtain" mı belirsiz, `toplama`nın yerleşik İngilizce karşılığı yok. Çeviri burada
olmayan bir terminoloji uydurmak olur — isterler §7.5'in tam olarak uyardığı şey.
Şablon ve işaret değerlerinin karşılığı net olduğu için onlar çevrildi.

## 3. Yerleşim oranları (tasarımdan çıkarıldı, göz kararı değil)

Tasarım çerçevesi **1366x1024** (iPad yatay). Hedef cihaz Android tablet; test AVD'si
**1280x800 dp**. Bu yüzden değerler **oran + sınır** olarak yazılır:

| Bölge | Tasarım | Oran | Sınır |
|---|---|---|---|
| Sol oda listesi | 240px | %17,6 | en az 200dp, en çok 280dp |
| Orta tuval | 806px | %59 | kalan alan (`flex-1`) |
| Sağ özellik paneli | 320px | %23,4 | en az 260dp, en çok 360dp; **0'a katlanabilir** |
| Şablon seçici | 980px | %71,7 | en çok 980dp |
| Tuş takımı kutusu | 520px | %38 | en çok 520dp |

**Dokunma hedefleri (F0-10, en az 44pt kuralı):** ürün tipi 80 · tuş takımı tuşu **74**
(isterler "76" diyor, HTML `keyStyle` 74 — **74 doğru**) · buton 52-56 · çip/oda satırı 44-52.

Üç parçalı düzen dar ekranda bozulmamalı. `width: 240` gibi sabit yazma; `layout.ts`'teki
oranı kullan ve sınırlarla kırp.

## 4. Renk ve tipografi

Hepsi `tailwind.config.js`'te tanımlı, token adıyla kullanılacak:

- Birincil: `primary` / `primary-dark` / `primary-light` / `primary-border`
- Metin: `text` / `text-secondary` / `text-muted` / `text-label`
- Yüzey: `surface` / `surface-alt` / `surface-raised`, kenar `line` / `line-strong` / `line-soft`
- Zemin: `canvas` (tuval), `page` (sayfa)
- **Eksik ölçü: `eksik-*` kehribar seti.** Kırmızı/hata tonu **kullanma** — eksik ölçü hata
  değil hatırlatma (F0-11).
- Ürün rozetleri: `tul` / `fon` / `stor` / `plise` / `kornis` (`-bg`, `-fg`)

Font: gövde `font-sans` / `font-sans-medium` / `font-sans-semibold` / `font-sans-bold`
(Barlow). **Rakamlar `font-num*`** (Barlow Semi Condensed) — ölçü sayıları bu ailede
yazılır. Fontlar `expo-font` + `@expo-google-fonts/*` ile yüklenir; yüklenmeden ekran
render edilmez.

> **Neden `font-sans-semibold`, `font-semibold` değil:** Tailwind'in kendi `fontWeight`
> yardımcıları da `font-medium` / `font-semibold` / `font-bold` adını taşıyor. `fontFamily`
> anahtarına aynı adı verirsek tek sınıf hem `font-family: Barlow_600SemiBold` hem
> `font-weight: 600` basar; Android'de ağırlığa özel font dosyasıyla `fontWeight`'i
> birlikte vermek fontun varsayılana düşmesine yol açabilir. `sans-` öneki çakışmayı
> kaldırır. **`font-semibold`/`font-medium`/`font-bold` kullanma.**

## 4b. İkonlar — tek kaynak (karar 2026-09-10)

**İkonlar `@expo/vector-icons`'tan gelir.** Unicode karakter (`✎`, `✕`) ikon olarak
kullanılmaz: sistem fontundan gelir, cihazdan cihaza değişir, ağırlığı ve dolgusu
kontrol edilemez — ilk denemede kalem ince ve "gerçekçi" çıktı, sahibi içi dolu
istedi ve Unicode ile bunu garanti etmek mümkün değil.

- **Aile: `MaterialIcons`** (içi dolu set). Gereken her yerde aynı aile kullanılır;
  ekrandan ekrana ikon dili kaymasın. Başka aile gerekiyorsa **PM'e sor.**
- Kalem `edit`, kapatma `close`, ekleme `add`. Diğerleri gerektiğinde eklenir.
- Renk `tailwind.config.js` token'ından gelir, hex yazılmaz; ikonun kendi boyutu
  dokunma hedefiyle karıştırılmaz — **ikon küçük olabilir, dokunma hedefi yine de
  en az 44dp** (F0-10).
- Font tabanlı olduğu için `expo-font` üzerinden yüklenir; **native derleme gerektirmez.**
  Yeni bir ikon paketi (özellikle `react-native-svg` gibi native modül) kurulmaz.

## 5. Kırmızı çizgiler (ihlal = ürün bozulur)

1. **Çizimden VERİ çıkar, resim değil.** Serbest vektör editörü değil, **parametrik pencere
   kurucusu**. Usta elle çizmez; şablon basılır, sayı girilir, render ölçekli üretilir.
   Snapshot/PNG üretme, path düzenleme aracı yazma.
2. **`null` değildir `0`.** Boş ölçü `null`; ekranda `?`. Kullanıcı `?` **giremez**.
3. **Ham `Number()` yok.** Ölçü metni yalnız `parseNum` ile çevrilir.
4. **Fiyat, miktar, kumaş yok.** Faz 0'da fiyat motoru yok; m² veya kumaş miktarı
   türetmeye çalışma. Bilinmeyen kural varsa **elle giriş bırak, kural uydurma.**
5. **Toplam genişlik saklanmaz, türetilir** (`toplamGenislik`).
6. **Jenerik konum ismi yok.** "sol kanat / orta / sağ kanat" kullanılmaz; konum seçenekleri
   pencerenin **gerçek parçalarından** üretilir (`Parça 1 · 96`) + "Tam genişlik".
7. **Tuş takımı konumu hesaplanır**, tasarımdaki gibi elle eşleştirilmez: düzenlenen alanın
   ölçülen ekran konumundan (`onLayout` / `measureInWindow`) kaçırılır.
8. **Piksel sabitli yerleşim yok** (bkz. §3).
9. **"Kavisli" bir şablon DEĞİL, bir işaret.** Şablonlar: düz · balkon kapılı · kademeli ·
   köşe · **boş/serbest**. Kavis bir `isaret` tipidir.
10. **Türkçe karakter yok** dosya/değişken adında (`genislik`, `olcum`). Kullanıcıya görünen
    metinler tam Türkçe. Domain Türkçe-ASCII, teknik kod İngilizce.

## 6. Her görevin bitiş şartı

Görev "bitti" demek için **hepsi** sağlanmalı:

1. `npx tsc --noEmit` temiz.
2. `npm test` geçiyor. **Saf mantık eklediysen testini de yaz** (domain fonksiyonu, hesap,
   ayrıştırma). Component testi Faz 0'da beklenmiyor.
3. Cihazda çalışıyor — PM doğrular, dev iddia etmez.
4. Tek bir commit, gövdesinde **hangi F0 maddesini kapattığı** ve verilen kararların gerekçesi.
5. `TASK.md`'deki ilgili kutu işaretlendi. **Yeni madde ekleme — o scope creep, PM'in işi.**

## 7. Görev sırası

| # | Görev | İster | Durum |
|---|---|---|---|
| G1 | Üç parçalı esnek yerleşim + Zustand deposu + oda listesi (ekle/listele/sil/seç) | F0-1 | sırada |
| G2 | Şablon seçici → pencere ekleme; parçalar `null` doğar | F0-2 | bekliyor |
| G3 | Skia ölçekli render + `?` gösterimi + 44pt dokunma katmanı | F0-5, F0-6, F0-10 | bekliyor |
| G4 | Tuş takımı, satır içi toplama, "Sil" boşaltır, cm/mt | F0-7 | bekliyor |
| G5 | Genişlik parçası ekle/sil/sırala + parça başına yükseklik | F0-3, F0-4 | bekliyor |
| G6 | Ürün katmanı + konum şeması | F0-8, F0-9 | bekliyor |
| G7 | Eksik ölçü özeti + işaretler | F0-11 | bekliyor |

## 7b. Sahibi kararları (sonradan gelen, contract'ı ezer)

- **2026-09-10 — Oda ekleme tek dokunuş, isim girişi yok.** Üç seçenek tartışıldı
  (kısaltma çipleri · hazır isimli modal · anında `Oda N`); sahibi üçüncüsünü seçti.

  **Kural:** "Oda Ekle" **hiçbir şey sormaz**, odayı anında `Oda 1` / `Oda 2` / `Oda 3`
  adıyla oluşturur ve seçili yapar. Hazır kod çipi yok, hazır isim listesi yok, modal yok,
  ekleme anında metin girişi yok.

  **Yeniden adlandırma bu kurguda taşıyıcıdır, isteğe bağlı değil** — onsuz oda adları hiç
  oluşmaz ve imalat föyünde `Oda 3 . Fon` satırı imalatçıya hiçbir şey söylemez
  (isterler §5 föy satırı `oda kodu . ürün tipi = …`). Bu yüzden F0-1'e girer:
  - Seçili odanın adı **orta tuval alanının üstünde** görünür ve dokununca düzenlenir.
    Gömülü bir menüye saklanmaz.
  - "Oda Ekle" sonrası **isim alanı otomatik odaklanır, klavye açılır.** İsteyen "Salon"
    yazıp geçer, istemeyen yok sayıp ölçüye başlar. İsimlendirmek isteyene ekstra dokunuş
    yok, istemeyene engel yok.
  - **Boş ad kabul edilmez; oda mevcut adını korur.** (İlk yazımda "ad boş bırakılırsa
    `Oda N` geri gelir" demiştim — belirsizdi. Doğru davranış: boş girişte hiçbir değişiklik
    uygulanmaz. Yeni oda zaten `Oda N` adıyla doğduğu için kural karşılanıyor; elle
    adlandırılmış bir odayı — "Salon" — boşaltmak onu generic isme **döndürmez**, çünkü
    usta ismi silmek değil değiştirmek ister.)
  - **Otomatik odaklanmada metin baştan sona seçili gelir**, ilk tuş vuruşu `Oda N`i
    değiştirir. Yoksa imleç metnin sonuna düşer ve "Salon" yazan usta `Oda 1Salon` elde
    eder — cihazda görüldü. **Elle dokunarak düzenlemeye girildiğinde seçili gelmez**,
    imleç normal davranır: orada niyet mevcut adı düzeltmek, komple değiştirmek değil.

  **"Oda Ekle" butonunun görünümü — tasarımdan alındı, göz kararı değil**
  (`Perde Olcu Ekrani.dc.html` satır 73-76):
  - Sol panelin en altında **ayrı bir bölme**: üstünde `1px` ayırıcı çizgi (`#E6EBEC`),
    iç boşluk 12/14/16.
  - Buton tam genişlik, yükseklik **54** (`DOKUNMA.butonMin/Max` 52-56 aralığında),
    köşe yarıçapı 12, **`2px dashed` kenarlık**.
  - Renkler: kenarlık `#9CBDB9`, zemin `#F1F8F7`, metin `primary-dark` (`#0B5D56`).
    İlk ikisi mevcut palette yoktu; `tailwind.config.js`'e **`oda-ekle-border` ve
    `oda-ekle-bg`** adlarıyla eklenecek. En yakın tona yuvarlama yapılmaz.
  - İçerik: `+` işareti ve `Oda Ekle` metni yan yana, 8 boşlukla; metin `font-sans-bold`.

  **Numaralandırma `sira` ile aynı tuzağa düşmemeli.** `Oda N` numarası oda **sayısından**
  türetilmez — silme sonrası çakışır. Kural: mevcut adları `^Oda (\d+)$` kalıbıyla tara,
  en büyük numarayı bul, bir fazlasını ver; eşleşen yoksa `Oda 1`. Elle adlandırılmış
  odalar (`Salon`) bu taramaya girmez.

## 7b-2. Oda satırı: kalem ikonu ve güvenli silme (sahibi kararı 2026-09-10)

**Kapatılan hata:** oda satırındaki `Sil` yazısı tek dokunuşla, **onay sormadan** siliyordu.
Faz 0'da geri alma ve kalıcılık yok; sahada ayakta, kirli parmakla yanlış dokunuş odanın
bütün pencerelerini ve ölçülerini geri dönüşsüz siler. Sık ve zararsız iş (isim düzeltme)
ile nadir ve yıkıcı iş (silme) aynı yerde, aynı maliyetle duruyordu.

**Yeni kural:**

- Oda satırının sağındaki `Sil` yazısı **kalem ikonuyla** değişir. Dokunma hedefi en az 44dp.
- Kaleme dokununca üç seçenekli bir sistem uyarısı açılır: **"Adı Değiştir" · "Odayı Sil" ·
  "Vazgeç"**. Özel bir menü component'i yazılmaz; RN'in kendi `Alert`'i kullanılır — Faz 0'da
  cila değil hız ve güvenlik önemli.
- **"Adı Değiştir"** o odayı seçer ve **tuvalin üstündeki başlığı** düzenleme moduna alır.
  Yeni bir düzenleme arayüzü yazılmaz; §7b'deki mevcut mekanizma kullanılır — aynı iş iki
  ayrı yerde iki ayrı kodla yapılmaz. Metin seçili gelir (§7b otomatik odaklanma kuralı).
- **"Odayı Sil"** ikinci bir onay sorar. Onay metni ne kaybedileceğini söyler: oda **ve
  içindeki ölçüler**. "Emin misiniz?" gibi içeriksiz bir soru yeterli değil.
- Tuvalin üstündeki başlığa doğrudan dokunma **hızlı yol olarak kalır** (tek dokunuş,
  §7b). Kalem, silmenin de bulunabildiği kapıdır.

**Neden modal değil:** "Oda Ekle" için ayrı bir isim-girişi modal'ı tartışıldı ve
**reddedildi**. Mevcut akış zaten odayı isimlendirerek oluşturuyor (oda doğar → başlık
odaklanır, metin seçili → usta yazar). Modal adım sayısını azaltmıyor, bir adım **ekliyor**
ve tuvali örtüyor. Kazandırdığı tek şey "şu an isim giriyorsun" anının belirginliği; bedeli
sahada her oda için fazladan bir kapatma dokunuşu.

## 7c. Tasarımdan bilinçli sapmalar — üst bar

Tasarımın üst barı (`Perde Olcu Ekrani.dc.html` satır 33-51, yükseklik 68px) beş öğe
taşıyor. Faz 0'da **dördü kasıtlı olarak yok**, biri yer değiştirdi:

| Öğe | Karar |
|---|---|
| Geri oku | **Yok** — sipariş akışı navigasyonu, Faz 1 (F1-5). Faz 0 tek ekran, gidilecek yer yok. |
| Müşteri adı ("Kazım Yıldırım") | **Yok** — `musteri` Faz 1 (F1-1). Faz 0'da müşteri kaydı yok. |
| "Ölçü alınıyor · Salon 1" | **Var, yeri değişti** — oda bağlamı Faz 0'a ait. Bizde tuvalin üstünde, düzenlenebilir başlık olarak duruyor (§7b). |
| "Çevrimdışı, N kayıt bekliyor" | **Yok** — senkron Faz 2 (§6). Faz 0'da yazılsaydı ekranda **yalan** olurdu; arkasında kuyruk yok. |
| "Siparişi Tamamla" | **Yok** — siparişi kilitle Faz 1 (F1-8). |

**Faz 1'e devredilen açık iş — oda adı iki yerde olacak.** Üst bar geldiğinde oda adı hem
üst barın alt satırında hem tuvalin üstünde görünür; bu, `CLAUDE.md`'nin "aynı kavram iki
isimle dolaşmasın" kuralının ihlali olur. Birleştirilirken **düzenlenebilir olan kazanır**:
tasarımın alt satırı salt okunur, çünkü tasarım oda adının başka yerden geldiğini
varsaymıştı; §7b kararı (ekleme anında isim sorulmaz, sonradan düzenlenir) o varsayımı
geçersiz kıldı.

**Üst bardaki ad, müşteri kaydı değil "dosya" adıdır** (sahibi açıklaması 2026-09-10).
Ustanın zihnindeki model: sipariş akışında "dosya oluştur" der, dosyaya işin sahibini
çağrıştıran bir ad verir — `Ahmet`, `Ahmetin Evi` — ve dosyaya girince ölçü ekranına düşer.
Yani çalışma bağlamı **dosya adı + oda adı**. Tasarımdaki "Kazım Yıldırım" bir `musteri.ad`
alanı değil, o dosyanın adı.

Bu, Faz 1'de kapatılacak **iki soru** doğuruyor (şimdi karar verilmiyor, kaybolmasın diye
yazıldı):

1. **`siparis`in adı yok.** §5 `siparis (tarih, teslim_tarihi, model_no, not, mod, durum,
   kilitli)` diyor — isim alanı bulunmuyor. `Ahmetin Evi` bu modelde duracak yer bulamıyor.
   Ya `siparis`e bir `ad` eklenir, ya ad `musteri.ad`'dan türetilir; ikincisi ustanın
   örneğini **karşılamıyor**, çünkü "Ahmetin Evi" bir müşteri adı değil.
2. **İki seviye mi, tek seviye mi.** §5 `musteri → siparis` kuruyor ve F1-2 "müşteri detay =
   sipariş listesi" diyor, yani bir müşterinin birden çok siparişi olabiliyor. Ustanın
   modeli tek bir "dosya". Aynı müşteriye ikinci iş geldiğinde iki model ayrışır.

**Dikey oranlar üst barla değişecek.** Tasarımda üç panelin yüksekliği `956px` = 1024 − 68.
Faz 0'da üst bar olmadığı için panel tam yükseklikte. §3'teki **yatay** oranlar bundan
etkilenmez; üst bar eklenince yalnız dikey alan yeniden hesaplanır.

## 7d. G2 — Şablonlar ve şablon seçici

### Şablon tanımları

Adlar ve açıklamalar **tasarımın kendi verisinden** alındı (`Perde Olcu Ekrani.dc.html`,
`templates` dizisi). Anahtarlar `src/domain/types.ts`'teki `SablonTipi` ile aynı olacak —
tasarımın iç anahtarları (`balkon`, `bos`) değil, tipteki açık adlar kullanılır.

| Ad | `SablonTipi` | Açıklama (tasarımdan, birebir) | Başlangıç parça sayısı |
|---|---|---|---|
| Düz Pencere | `duz` | Tek dikdörtgen | 1 |
| Balkon Kapılı | `balkon_kapili` | Yanda tam boy kapı, altta eşik | 2 |
| Kademeli | `kademeli` | Üst kenar iki farklı yükseklikte | 2 |
| Köşe Pencere | `kose` | L şeklinde, iki duvara dönen | 2 |
| Boş / Serbest | `serbest` | Parçaları kendim gireceğim | 0 |

> ⚠️ **Parça sayıları ÇIKARIMDIR, tasarımın verisi değil.** Tasarım her şablonun kaç
> parçayla doğacağını söylemiyor; sayılar yukarıdaki açıklamalardan türetildi ("tek
> dikdörtgen" → 1, "iki farklı yükseklik" → 2, "iki duvara dönen" → 2). **Tek yerde**
> (`src/domain/sablon.ts`) dursun ki süre testinde usta "balkon kapılı üç parça olmalı"
> derse tek satır değişsin. Bu sayılara dayanan başka bir kural yazma.

**Parçalar `genislik: null` doğar** (F0-6). Ekranda `?` görünür; kullanıcı `?` giremez.
`serbest` şablonu parçasız doğar, parçaları G5'te kullanıcı ekler.

### Şablon seçici — tasarımdan çıkarılan ölçüler

Kaynak: `Perde Olcu Ekrani.dc.html` satır 471-495.

- Kutu: genişlik oranı `YERLESIM.sablonSecici` (en çok 980), köşe yarıçapı 18,
  zemin `surface-raised`.
- Başlık şeridi: yükseklik 70, zemin beyaz, altında `line` çizgisi, iç boşluk 20.
  Başlık metni **"Pencere Ekle · Şablon Seç"**. Sağda 48x48 kapatma düğmesi
  (`MaterialIcons` `close`, §4b), köşe yarıçapı 12, `line` kenarlıklı.
- Gövde: iç boşluk 22/24/10, **beş sütunlu ızgara**, aralık 14. Dar ekranda beş sütun
  sığmıyorsa satır kaydırır; kart en az 150dp kalsın — **sabit sütun sayısı yazma.**
- Kart: üstte 104 yükseklikte önizleme alanı, içinde 112x76'lık şekil; altında ad
  (17, kalın, ortalı) ve açıklama (12.5, `text-muted`, ortalı).
- Altta not: **"Şablonu sonra değiştirebilirsin."** (13.5, `text-label`).

### Tasarımdan sapma: tek dokunuşla ekle

Tasarımda önce karta dokunulup **sonra "Tuvale Ekle"** butonuna basılıyor (iki adım).
Faz 0'da **tek adım**: karta dokunmak pencereyi oluşturur ve seçiciyi kapatır.
"Tuvale Ekle" butonu yazılmaz.

**Gerekçe:** tasarımın kendi alt notu "Şablonu sonra değiştirebilirsin." diyor — yani
seçim geri alınabilir. Geri alınabilir bir seçim için onay adımı hiçbir şeyi korumuyor,
sadece sahada her pencere için fazladan bir dokunuş ekliyor. Oda ekleme kararıyla da
tutarlı (§7b: tek dokunuş, soru sorma). **Süre testinde ustanın tepkisine göre gözden
geçirilecek.**

## 7e. G3 — Ölçekli render, `?` ve dokunma katmanı

### Katman ayrımı (contract §1'in uygulaması)

- **Skia çizer:** pencere çerçevesi, parçalar arası dikey ayırıcılar, ürün katmanı
  geometrisi (G6). Yani **şekil**.
- **RN çizer:** her sayı, her `?`, dokunulabilir hedefler. `<Canvas>`'ın üstünde
  `pointerEvents="box-none"` bir `View`, içinde mutlak konumlu `Pressable`'lar.
- Sayıları Skia `Text` ile çizmek ve hit-test'i elle yazmak **yasak** — F0-10'un 44dp
  hedefi, basılı durum ve G4'te tuş takımının konum hesabı bu ayrımdan geliyor.

### Ölçek kuralı

Parçalar gerçek orana göre çizilir (F0-5, `flex: 96 / 180 / 93` mantığı doğrulandı).

**Girilmemiş parça sorunu:** `null` genişlikli bir parçanın oranı yoktur. Kural:

- Girilmiş parçalar kendi değerleriyle ağırlıklanır.
- **Girilmemiş parça, girilmiş olanların ortalaması kadar ağırlık alır.**
- Hiçbiri girilmemişse hepsi eşit bölünür.

> Bu bir **gösterim sezgisidir, sektör kuralı değil** — §7.2'nin yasakladığı türden bir
> iş kuralı uydurma değil. Amaç: usta 96 yazdığında o parçanın anında tepki vermesi, ama
> boş parçaların sıfıra çökmemesi. Tek yerde dursun, süre testinde gözden geçirilecek.

### Toplam genişlik

F0-3: **otomatik, parantez içinde, kağıttaki konumda.** `totalWidth()` kullanılır —
elle toplama yazılmaz. Parçalardan biri boşsa toplam `?` görünür (§8'deki açık soru;
davranış değiştirilmez).

### Boş ölçü gösterimi (F0-6)

- Boş alan otomatik `?` basar. **Kullanıcı `?` giremez.**
- Kehribar token seti (`eksik-*`). **Kırmızı/hata tonu kullanılmaz** — eksik ölçü hata
  değil hatırlatma.

### Tuval yerleşimi (tasarımdan)

`Perde Olcu Ekrani.dc.html`: tuval alanı iç boşluk **56/92/40/36**, pencereler arası
aralık **96**, ortalanmış. Pencere kutusu uygun alana sığacak şekilde ölçeklenir.
Odadaki **bütün** pencereler çizilir; sığmazsa satır kaydırır.

### Pencere kutusu boyutu — pencereler birbirine göre ölçeklenmez

Tasarımda pencere kutuları **320px** (W1) ve **240px** (W2). Ama W1'in toplamı 369 cm,
W2'ninki 364 cm — neredeyse eşit. Yani **tasarım pencereleri birbirine göre
ölçeklemiyor**, kutu genişlikleri keyfi.

**Karar: ölçeklemiyoruz, tasarım burada doğru.** Gerekçe F0-5'ten değil **F0-10'dan**
geliyor: 400 cm'lik bir pencerenin yanında 60 cm'lik pencere kutunun %15'i olurdu ve
sayıları 44dp dokunma hedefine sığmazdı. Pencereler arası ölçekleme, isterlerin kendi
dokunma hedefi kuralıyla çelişiyor.

- **Pencere içinde** parça oranları gerçek (F0-5'in istediği bu).
- **Pencereler arasında** her kutu aynı nominal genişlikte.
- Kutu genişliği ve en-boy oranı `theme/layout.ts`'te tek yerde; tasarımın 320px'i
  1366 referansına oranlanarak alındı.

### Tasarımın çizim anatomisi — G5'te uygulanacak

`Perde Olcu Ekrani.dc.html` satır 114-140'tan çıkarıldı. **G3'te uygulanmadı** (G3'ün
brief'i katman ayrımı + ölçek + `?` idi); G5'te yükseklikler ve yan sütun gelince çizim
zaten değişeceği için ikisi **tek turda** birleştirilecek.

- **Pencere hattı `2px`**, renk `#14201F` (`text` token'ı). G3 şu an 1px çiziyor.
- **Tam boy dikey ayırıcı YOK.** Tasarımda bölünme, **üst kenarın parça başına
  11px'lik parçalara ayrılmasıyla** anlatılıyor (`border:2px solid #14201F;
  border-bottom:none`, aralarında 2px boşluk). G3 şu an tam boy ayırıcı çiziyor.
  Gerekçe: genişlik parçası bir **ölçüm aralığı**, mutlaka fiziksel ayrı kanat değil.
- **Gövde yüksekliği** referansta `250px`, `border-top:none`, zemin beyaz.
- **Sayı kutusu stili** (girilmiş değer için): beyaz zemin, köşe 8, `1px #D0DADB` kenar,
  **altında `3px #7FB6B0` vurgu**, hafif gölge; sayı Barlow Semi Condensed 28/600.
  İki yeni token gerekecek: `chip-border` (`#D0DADB`), `chip-accent` (`#7FB6B0`).
  Boş değer için kehribar `eksik-*` seti kalır.
- ~~**Yan yükseklik sütunu:** genişlik `44px`, çizgili zemin
  (`repeating-linear-gradient` 5px/5px `#F2F5F5`/`#E4EAEA`), sağında `1px #C6D0D1`,
  içinde yükseklik sayısı Barlow Semi Condensed 22/600, renk `text-secondary`.~~
  **YANLIŞ OKUMA — G5b araştırmasında düzeltildi.** O 44px'lik çizgili sütunlar
  yükseklik değil, **ürün katmanıdır**: gövdenin İÇİNDE, sol ve sağ kenarda
  duruyorlar ve ikisi de `80` yazıyor — pencere 369, ortadaki Stor 200, yanlarda
  kalan fon panelleri. Görüşme §4 bunu doğruluyor: *"yanlarda dikey fon parçaları
  kendi genişlikleriyle (80, 182)"*. Yani bu bir **genişlik** göstergesi ve
  **G6'nın işi** (F0-8/F0-9), G5b'nin değil. G5b'de uygulanmadı.
  Gerçek yükseklik anatomisi aşağıda, §7h'de.
- **Teal çerçeve seçim göstergesidir**, pencerenin kendi hattı değil:
  `frame(on, …)` → `2px solid #0E7C73`, köşe 8, zemin `rgba(14,124,115,.05)`.
  Yanında 12x12 tutamaklar (`3px solid #0E7C73`). Seçim görselleştirmesi G5'te.

### G3'te OLMAYACAK

Ölçü **girişi** yok (G4 tuş takımı), parça ekle/sil/sırala yok (G5), yükseklik yok
(G5 — `HeightPoint`'ler henüz üretilmiyor), ürün katmanı yok (G6), işaret yok (G7).
Sayıya dokunmak G3'te yalnız **görsel seçim** yapar; düzenleme G4'te bağlanır.

## 7f. G4 — Sayısal tuş takımı (F0-7)

Tasarımdan birebir çıkarıldı (`Perde Olcu Ekrani.dc.html` satır 440-470 ve 749-768).

### Kutu ve arka perde

- Kutu: genişlik `YERLESIM.tusTakimiKutusu` (en çok **520**), zemin beyaz, köşe **18**,
  gölge `0 24px 60px rgba(14,32,31,.35)`. Mutlak konumlu.
- Arka perde: `rgba(14,32,31,.28)`; **dokununca kapanır**.

### Başlık şeridi

`padding 16/20/12`, altında `1px` çizgi (`#E6EBEC`). Solda alt alta: alan etiketi
(13, kalın, BÜYÜK HARF, harf aralığı `.08em`, `text-label`), o anki değer, ipucu satırı.
Sağda **cm / mt** çipleri, aralarında 8.

### Tuşlar

4x4 ızgara, `gap 10`, `padding 14/16/16`. Tuş yüksekliği **74** (isterler "76" diyor,
HTML `keyStyle` 74 — 74 doğru), köşe 12.

```
1  2  3  Sil
4  5  6  ⌫
7  8  9  +
,  0  00 Tamam
```

- **Rakam tuşu:** zemin beyaz, metin `text`, kenar `1.5px` `line`.
  Yazı tipi **Barlow Semi Condensed 600, 33**.
- **Yardımcı tuş** (`Sil` · `⌫` · `+`): zemin `#E9EEEE`, metin `text-secondary`,
  kenar `1px` `line`, **Barlow 700, 19**. Yeni token: `key-alt-bg` (`#E9EEEE`).
- **Tamam:** zemin `primary`, metin beyaz, **Barlow 700, 20**.

### Davranış

- `Sil` → alanı **boşaltır** (`null`), sıfırlamaz (F0-6). Giriş durumu tamamen sıfırlanır.
- `⌫` → son karakteri siler; işlem varsa ikinci terimden, yoksa birinciden.
- `+` → satır içi toplama başlatır; zaten açıksa bir şey yapmaz.
- `Tamam` → **`evaluateKeypadInput` ile hesaplanır.**
  ⚠️ Tasarımın kendi kodu burada `Number(st.a) + Number(st.b)` yazıyor — **isterler
  §7.4'ün tam olarak uyardığı hata.** `Number("5,60")` = `NaN`. Tasarımı kopyalama.
- Rakam/virgül → işlem varsa ikinci terime, yoksa birinciye eklenir.

### cm / mt

Saklama **her zaman santim** (§1). `mt` yalnız **giriş** kolaylığı:

- Tuş takımı **cm** ile açılır.
- `mt` seçiliyken girilen değer **önce hesaplanır, sonra ×100 yapılıp** santim olarak
  saklanır. `1,80 + 0,05` mt → `1.85` → **185 cm**. Sıra önemli.
- Birim seçimi yalnız o girişi etkiler; alanda saklı değer daima santimdir.

### Konum — hesaplanır, elle eşleştirilmez

Tasarım `br` / `tl` / `left` diye üç sabit konum tutuyor (§7.6: mockup'ta gerçek olmayan).
**Kodda düzenlenen alanın ölçülen ekran konumundan hesaplanacak:**

- Kutu, düzenlenen alanın dikdörtgenini **örtmemeli** — usta ne yazdığını görmeli.
- Tercih sırası: alanın altı → üstü. Ekran dışına taşacaksa diğer tarafa geçer.
- Yatayda alana hizalanır, ekran kenarlarına bir kenar boşluğuyla kırpılır.

### G4'te OLMAYACAK

Yükseklik girişi yok (`HeightPoint`'ler G5'te doğuyor). Parça ekle/sil/sırala yok.
Ürün katmanı, işaret, eksik özeti yok.

## 7g. G5a — Pencere seçimi ve genişlik parçası yönetimi (F0-3)

### Pencere seçimi

Sağ panelin hangi pencereyi göstereceği için seçim gerekiyor. Tuvalde bir pencereye
dokunmak onu seçer. Seçim göstergesi tasarımdan (§7e): `2px solid` `primary` çerçeve,
köşe 8, zemin `rgba(14,124,115,.05)`, köşelerde 12x12 tutamaklar. **Tutamaklar Faz 0'da
dekoratif değil — hiç çizilmeyecek** (boyutlandırma yok, F0'da yeniden ölçekleme isteri
yok). Sadece çerçeve ve zemin.

### Sağ panel — "Genişlik Parçaları" bölümü

Tasarımdan (`Perde Olcu Ekrani.dc.html` satır 368-388):

- Bölüm etiketi: 12, BÜYÜK HARF, harf aralığı `.1em`, `text-label`, kalın.
- Etiketin sağında ipucu: **"tuvalden düzenle"** (12, `#A5B1B2`, 600).
  **Bu satır F0-10'un panel tarafındaki karşılığı** — sağ panel sayı kutusu tutmaz,
  sayının asıl düzenleme yeri tuvaldir. Tasarım bunu kullanıcıya açıkça söylüyor.
- Satır: yükseklik 44, `1px` `#E3E9E9` kenar, köşe 10, zemin `#FCFDFD`.
  İçinde: parça adı (15/600, `text-secondary`), değeri **salt okunur**
  (Barlow Semi Condensed 21/600), ve silme düğmesi (34x34, eksi ikonu).
- **"+ Parça Ekle"**: yükseklik 40, köşe 10, `1.5px dashed #B9C4C5`, beyaz zemin,
  Barlow 15/600.
- **"Toplam"** satırı: yükseklik 44, köşe 10, zemin `primary-light`, `1px`
  `primary-border`, etiket 15/700 `primary-dark`, değer Barlow Semi Condensed 25/700
  `primary`. Değer `totalWidth()`'ten gelir; parçalardan biri boşsa `?`.

Yeni token'lar: `row-border` (`#E3E9E9`), `row-bg` (`#FCFDFD`), `dashed-line`
(`#B9C4C5`), `hint-muted` (`#A5B1B2`).

### Sapma: sıralama sürükleyerek değil, ok tuşlarıyla

Tasarımda satırın solunda **sürükleme tutamacı** var (altı nokta ikonu). Faz 0'da
**yerine ↑ / ↓ düğmeleri** konacak.

**Gerekçe:** hedef kullanım sahada, ayakta, kirli parmakla. Sürükle-bırak 44dp'lik bir
satırda hassas ve hataya açık bir jest; yanlış bırakma parçaları karıştırır ve geri alma
yok. Dokunma güvenilir, sürükleme değil. Ayrıca sıralama **nadir bir düzeltme yolu** —
usta parçaları ölçtüğü sırayla, soldan sağa giriyor; sıralamaya hız için değil hata
düzeltmek için ihtiyaç duyuyor. Nadir ve düzeltici bir işlem için kırılgan jest yazmak
yanlış takas.

Düğmeler 34x34 çizilebilir ama **etkin dokunma hedefi `hitSlop` ile en az 44dp** olmalı.
İlk satırda ↑, son satırda ↓ etkisiz (görünür ama pasif).

## 7h. G5b — Yükseklikler ve çizim anatomisi (F0-4)

### Araştırma çıktısı: tasarımda yükseklik nerede çiziliyor

`Perde Olcu Ekrani.dc.html`, üç pencerenin üçünde de aynı desen:

| Varyant | Pencere | Genişlik parçası | Yükseklik kutusu | Satır |
|---|---|---|---|---|
| main | P1 (320px gövde 250) | **3** (96/180/93) | **2** — `255` `top:0 h:125`, `258` `bottom:0 h:125` | 146-160 |
| main | P2 (240px gövde 214) | **3** (60/244/60) | **2** — `257` `top:0`, `?` `bottom:0` | 204-217 |
| draft | P3 (380px gövde 240) | **2** | **2** — ikisi de `?` | 320-331 |
| marks | P3 (400px gövde 270) | **2** | **0** | 250-267 |

Kutu anatomisi (satır 148-151): gövdenin sağ DIŞINDA `right:-62px`, içinde
`1px` dikey cetvel çizgisi + `6px` boşluk + `44x60` kutu; kutu `border:1px
#D0DADB`, **`border-left:3px solid #7FB6B0`**, köşe 8, sayı Barlow Semi
Condensed 26/600 ve **`writing-mode:vertical-rl`** (dik yazılıyor). Boş değer
kehribar: `border:2px #E79B23`, zemin `#FDF0DA`, `?` 30/700 `#C97708`.

Sağ panel (satır 392-404): "Yükseklikler" bölümü, satır anatomisi genişlik
satırıyla aynı (44 / `#E3E9E9` / `#FCFDFD` / köşe 10), değer 21/600, solda
sürükleme tutamacı, sağda eksi düğmesi, altta **"+ Yükseklik Ekle"**. Veri
(satır 834-841) her pencerede sabit `[{Yükseklik 1}, {Yükseklik 2}]`.

**`w1H1..w1H4` yükseklik DEĞİL.** `handle(on, x, y)` (satır 709, 891-896) —
seçim çerçevesinin dört köşe tutamağı. Contract §7g zaten çizilmeyeceklerini
söylüyordu; teyit edildi.

### Çözülen çelişki: nokta sayısı parçaya bağlı

`BULGULAR.md` "P1 255/258" diyordu — üç parçalı pencerede iki yükseklik — ve
F0-4 "parça başına ayrı" diyordu. **Çelişki görünürdeydi, gerçek değildi.**

Karar, isterler belgesine göre verildi (CLAUDE.md: "çelişki olursa isterler
belgesi kazanır"):

- F0-4: *"Yükseklik **parça başına ayrı** girilir. Tek 'boy' alanı yok."*
- İsterler §5: `yukseklik_noktasi (**parca_ref**, yukseklik NULL olabilir)`.

İkisi birlikte tek modeli veriyor: **nokta parçaya bağlıdır, parça başına bir
tane.** `src/domain/types.ts` bunu zaten böyle yazmıştı (`HeightPoint.segmentId`).

Tasarımın "üç parça, iki yükseklik" hali bu modelde bir çelişki değil,
**"üçüncü parçanın yüksekliği henüz girilmemiş"** durumudur — `Ölçü = number |
null` semantiği bunu zaten temsil ediyor ve ekranda `?` çıkıyor. Ustanın
kağıdındaki "255 / 257 / 258 / 259 / 230" da (görüşme §4) zeminin düz
olmamasından doğan **parça başına düşüm** ölçüleri; sayının parça sayısından az
olması ölçülmemiş düşüm demek.

**Sonuç: PM'e/sahibine sorulacak bir şey kalmadı, madde kapandı.**

### Uygulama kararları

1. **Değişmez kural tek sınırda.** `reconcileHeightPoints(segments, points)`
   (`src/domain/heightPoint.ts`) her parçaya bir nokta garanti eder, yetimi
   düşürür, sırayı parçaya uydurur, hayatta kalanın nesne kimliğini korur.
   Store'un `updateWindowSegments` yardımcısı parçalara dokunan HER eylemden
   sonra bunu çağırır — `addWindow`, `addSegment`, `removeSegment`,
   `moveSegmentUp/Down` hiçbiri yükseklikleri ayrıca düşünmez. Kuralı beş çağrı
   yerine tek sınıra koymanın gerekçesi: unutulan tek çağrı sessizce yetim nokta
   ya da yüksekliği girilemeyen parça üretirdi.
2. **Sağ panelde "+ Yükseklik Ekle" ve satır silme YOK** (tasarımdan sapma).
   Nokta kümesi parçalardan türüyor; serbest ekleme/silme parçasız nokta
   üretirdi. Nokta eklemenin yolu parça eklemektir. Bölüm salt okunur.
3. **Sayı yatay yazılıyor** (tasarımdan sapma). `writing-mode:vertical-rl`in
   RN karşılığı `transform: rotate`; döndürülmüş düğümün `measureInWindow`
   ölçüsü döndürmeden ÖNCEKİ dikdörtgeni verir ve tuş takımının konumu bu
   ölçümden hesaplanıyor (§7f: "konum hesaplanır, elle eşleştirilmez").
   Döndürme tuş takımını yanlış yere açardı. Karşılığında kutu 44 yerine **52**
   geniş, sayı 26 yerine **22** punto.
4. **Sütun kutunun İÇİNE alındı.** Tasarım `right:-62px` ile dışarı taşıyor;
   yan yana iki pencerede bu, sütunun komşu pencerenin üstüne binmesi demek.
   `LAYOUT.windowBox` 320 → **390** oldu (320 çizim + 70 sütun).
5. **Sütun genişliği oran değil sabit dp** (`HEIGHT_COLUMN_WIDTH`): içinde
   F0-10'un 44dp hedefi var, ekran genişliğiyle küçülemez. Çizim alanı
   `boxWidth` eksi bu sabit.
6. **`WINDOW_BOX_ASPECT_RATIO` paydası 250 → 340.** 250 tasarımın yalnız gövde
   yüksekliğiydi; oran kutunun tamamına uygulandığı için toplam genişlik
   etiketi, sayı satırı ve üst kenar parçaları gövdenin payından yiyordu ve
   pencere cihazda basık çıkıyordu. 340 = 30 + 49 + 11 + 250.
7. **Ölçü kutusu ortak component oldu** (`MeasurementChip`): genişlik ve
   yükseklik aynı "dolu/boş" görsel dilini konuşuyor, iki yerde kopyalanmadı.
   Vurgu şeridi genişlikte altta, yükseklikte solda (tasarımın kendi ayrımı).

### Çizim anatomisi — §7e'nin uygulanan hali

- Pencere hattı **`2px`** (G3 çerçeveyi 2, ayırıcıları 1.5 çiziyordu).
- **Tam boy dikey ayırıcı kaldırıldı.** Bölünme yalnız üst kenarın parça başına
  **11px'lik ⊓ parçalara** ayrılmasıyla anlatılıyor, aralarında 2px boşluk.
  Gövde bölünmemiş tek alan olarak kalıyor — hem "genişlik parçası bir ölçüm
  aralığı, mutlaka fiziksel kanat değil" gerekçesi, hem G6'nın ürün katmanına
  temiz zemin.
- Gövdenin üst kenarı yok; sol + alt + sağ çiziliyor.
- Dolu sayı kutusu: beyaz zemin, köşe 8, `chip-border` (`#D0DADB`) kenar,
  `chip-accent` (`#7FB6B0`) 3px vurgu, hafif gölge (Android'de `elevation`).
  İki yeni token `tailwind.config.js`'e eklendi.
- Toplam genişlik etiketi tasarımın ölçüsüne çekildi: 25/700, `primary`
  (boşsa `eksik-text`).

### G5b'de OLMAYACAK

Şablona özel geometri (kademeli basamak, köşe L) hâlâ yok. Ürün katmanı ve
çizgili yan panel G6 (F0-8/F0-9), işaretler G7 (F0-11).

## 7i. G6 — Ürün katmanı ve konum (F0-8, F0-9)

### Tasarımın "Perde Ekle" penceresinin yarısı Faz 0 dışı

Tasarım (`Perde Olcu Ekrani.dc.html` satır 505-620) 1060x876'lık dört adımlı bir
pencere çiziyor: **1 · Ürün Tipi · 2 · Kumaş Kataloğu · 3 · Konum · 4 · Miktar ve
Fiyat.**

İsterler F0 kapsam listesi: *"**Faz 0'da OLMAYACAK:** kalıcılık, giriş, müşteri
kaydı, **fiyat**, PDF, senkron, **kumaş kataloğu**, ayarlar."*

Yani **2 ve 4 numaralı adımlar kapsam dışı.** Pencere yalnız **1 · Ürün Tipi** ve
**3 · Konum** ile kuruluyor; 1060x876 sabit ölçüsü de düşüyor, kutu içeriğe göre
boyutlanıyor. `ProductLayer` tipinde zaten `kumas`, `birim`, `miktar`,
`birim_fiyat` yok — tip bunu baştan söylüyordu.

### Altıncı tipin adı "Toplama", "Aksesuar" değil

Tasarım `types` dizisinde **`Aksesuar`** yazıyor (satır 779). İsterler **F0-8**:
*"Ürün katmanı ekleme: tül, fon, stor, plise, korniş, **toplama**."* CLAUDE.md §2b
de `ProductType`u `'toplama'` diye kilitliyor. **İsterler kazanır** — hem kod
değeri hem kullanıcıya görünen etiket "Toplama".

### F0-9: tasarımın çift konum modeli kapanıyor

Tasarımda iki model yan yana duruyor (satır 571-581): jenerik
`Sol kanat / Orta / Sağ kanat` **ve** `posParts: ['Parça 1','Parça 2','Parça 3']`
— üstelik parça sayısı 3'e sabit. `posSummary` de ölçüyü `200 x 280` diye
gömüyor (satır 875).

F0-9 bunu zaten kapatmış: *"şema, seçili pencerenin **gerçek parça sayısına**
göre üretilir, bölgeler gerçek veriyle etiketlenir (`Parça 1 · 96`), artı 'Tam
genişlik' seçeneği. Jenerik 'sol kanat / sağ kanat' isimleri kullanılmaz."*

Uygulama: şema `win.widthSegments`ten üretilir, bölge genişlikleri tuvaldeki
oranın aynısını kullanır (`segmentDisplayWeights` — ikinci bir oran hesabı
yazılmaz), etiket `Parça N` + ölçü (`?` olabilir). `posSummary` satırı kalır ama
içinde ölçü yok: `Tip · Konum` (Faz 0'da en/boy yok).

### Konum referansı kaybolursa — `null`, silme değil

Parçaya bağlı bir katmanın parçası silinebilir. Üç seçenek vardı:

1. **Katmanı sil** — ustanın gerçekten satacağı ürünü bir ölçü düzeltmesi yüzünden
   sessizce yok eder. Veri kaybı.
2. **"Tam genişlik"e çevir** — konumu sessizce YANLIŞ söyler. §7.2'nin yasakladığı
   türden bir varsayım.
3. **Konumu `null` yap** — seçildi.

Gerekçe: isterler §5'in kendi başlık kuralı *"**NULL = '?'** demektir"*. Konum
referansının karşılığı kaybolduğunda doğru cevap "bilmiyorum"dur, tahmin değil.
`urun_katmani (tip, **konum_ref**, …)` bir referanstır; boşalabilir.

Sonuçları:
- Sağ panel satırı konumu kehribar `?` ile gösterir (F0-6 dili).
- **Tuvale çizilmez** — nereye çizileceği bilinmiyor; tahmini bir yere çizmek
  yanlış bilgi olur.
- G7'nin özeti bunu **ayrı bir sayı olarak** gösterir, "N ölçü eksik"in içine
  katmaz (bkz. §7j): konum bir ölçü değil, iki farklı eksiği tek sayıya
  toplamak sayının anlamını bulandırırdı.

`reconcileProductLayers` bu kuralı `reconcileHeightPoints` ile aynı sınırda
(`updateWindowSegments`) uygular.

### Çizimin görsel karşılığı (F0-8)

F0-8 üç tanesini adıyla veriyor: *"stor = ortada kutu, fon = taralı dikey panel,
korniş = üst çizgi + ayak noktaları"*. Plise'nin karşılığı tasarımda var. Kalan
ikisi (tül, toplama) **hiçbir kaynakta çizilmemiş**.

Tasarımdan çıkarılan ölçüler:

| Tip | Anatomi | Kaynak |
|---|---|---|
| `stor` | Ortada kutu, `2px solid primary`, köşe 6, zemin `primary-light` | satır 139-141 |
| `plise` | Ortada kutu, `2px solid #8A9A9B`, köşe 4, 45° çapraz tarama `#F4F7F7`/`#E2E9E9` 7px | satır 205-207 |
| `fon` | Dikey panel, 90° tarama `#F2F5F5`/`#E4EAEA` 5px, yan kenar `1px #C6D0D1` | satır 134-137 |
| `kornis` | Üst kenar boyunca çizgi + ayak noktaları | F0-8 + görüşme §4 |
| `tul` | **YOK** | — |
| `toplama` | **YOK** | — |

**Karar (DEV, açık soru olarak işaretli):** `tul` ve `toplama` için yeni bir
sektör görseli **uydurulmadı**. İkisi de konumu boyunca **etiketli sade bant**
olarak çizilir — dokusuz, yalnız tipin adı. Faz 0'da çizimin işi "burada, şurada
bir X var" demek; ayırt edici doku olmadan da bunu söyler. Süre testinde ustaya
sorulacak: *"tül ve toplama kağıtta nasıl görünüyor?"*

`kornis` gövdenin içine değil **üst kenarın üstüne** çizilir (fiziksel olarak
orada). Bu, isterler §5'in *"korniş odaya değil siparişe aittir"* notuyla
çelişmez: o not Faz 1'in veri modeli/belge yerleşimi hakkında, Faz 0'da sipariş
diye bir varlık yok ve F0-8 korniş'i çizilecek katmanlar arasında sayıyor.

**Skia tarafı:** tarama desenleri `repeating-linear-gradient` yok diye elle
çizilir — `<Group clip=…>` içine dizilmiş `Rect`/`Line`'lar. Katman ETİKETLERİ
Skia `Text` DEĞİL, üstteki RN katmanında (§1 kilitli karar). Katmanlar tuvalde
dokunulabilir değil; ekleme/silme sağ panelde.

### Sağ panel "Perdeler" bölümü

Tasarımdan (satır 407-419): satır `1px #E3E9E9` kenar, köşe 10, zemin `#FCFDFD`;
solda tip rozeti, "+ Perde Ekle" düğmesi yükseklik 46, köşe 10, `primary` zemin,
`0 2px 0 primary-dark` gölge.

Satırdaki kumaş/miktar/fiyat alanları Faz 0'da yok; yerlerine **konum** yazar.
Silme düğmesi eklenir (tasarımda yok ama ekleme varsa silme de olmalı; genişlik
parçası satırıyla aynı 34x34 + `hitSlop` deseni).

**Rozet rengi:** `tul`/`fon`/`stor`/`plise`/`kornis` için tasarımın kendi rozet
tokenları var. **`toplama` için yok** — tasarım bu tipi hiç çizmedi. Yeni bir ton
uydurmak yerine palette'in nötr çifti kullanılır (`surface-alt` zemin +
`text-secondary` metin).

### Ürün tipi seçici

Tasarımdan (satır 779-784): kutu yüksekliği **80** (= `TOUCH.productType`),
köşe 12, 19/700; seçili `primary` zemin + beyaz + `0 2px 0 primary-dark`,
seçili değil beyaz + `1.5px line-soft`. Altı tip tek satırda; dar tablette
satır kaydırır (piksel sabitli 6 sütunluk grid yazılmaz).

### G6'da OLMAYACAK

Kumaş kataloğu, miktar, birim, fiyat (kapsam dışı). Şablona özel geometri
(kademeli basamak, köşe L) hâlâ yok. İşaretler G7.

## 7j. G7 — Eksik ölçü özeti ve işaretler (F0-11)

### "N ölçü eksik" özeti

F0-11: *"Ekran üstünde 'N ölçü eksik' özeti, **hata tonunda değil hatırlatma
tonunda**."*

- **Yer:** üst şerit, oda adının sağında. Tasarımın 68px'lik üst barı Faz 0'da
  yok (§7c); Faz 0'da "ekranın üstü" bu şerit. `RoomTitle`ın kendi çerçevesi
  (kenar/zemin/en az yükseklik) `MeasurementScreen`e taşındı ki iki öğe aynı
  şeridi paylaşsın ve hizaları birbirine bağlı olmasın.
- **Kapsam:** seçili oda (bütün pencereleri).
- **Ton:** kehribar `eksik-*` seti, hap biçim (tasarım satır 332-335):
  `eksik-bg-alt` zemin, `eksik-border` kenar ve `?` rozeti, `eksik-dark` metin.
  Kırmızı/hata tonu **yok**.
- **Eksik yoksa hiçbir şey çizilmez.** "0 ölçü eksik" ya da "tamam" rozeti
  isterlerde yok, eklenmedi.

**İki sayı, tek sayı değil.** `measurements` girilmemiş genişlik + yükseklik
(F0-11'in istediği tam olarak bu). Konumu boşalmış ürün katmanı (§7i) **ayrı**
sayılır ve ayrı yazılır: `2 ölçü eksik · 1 perdenin konumu yok`. Gerekçe: konum
bir ölçü değil; ikisini toplamak "N" sayısının ne anlama geldiğini belirsizleştirir
ve usta neyi arayacağını bilemez.

**Tasarımın pencere başına "1 ölçü eksik" satırı alınmadı** (satır 218-223).
İsterler tek özet istiyor; ekranda iki farklı yerde iki farklı sayı göstermek
hatırlatmayı bulandırır.

### İşaretler

Dört işaret, **aç/kapa çipler** (tasarım satır 729-736): hap biçim, en az 44
yüksek (F0-10), seçili `primary` zemin + beyaz, seçili değil beyaz +
`1.5px line-strong`. Altındaki ipucu tasarımın kendi cümlesi: *"Seçilen işaret
çizime otomatik işlenir."*

Bir tip listede **en fazla bir kez** bulunur — tasarımın veri modeli (`s.chips`)
tip → boolean haritası. Aynı tipten iki işaret fiziksel olarak mümkün olabilir
(iki çentikli pencere) ama ne isterler ne tasarım bunu istiyor; varsayılmadı.

**İşaret pencereye aittir, parçaya değil** (isterler §5: `isaret` pencerenin
altında, `parca_ref` taşımıyor) — bu yüzden parça silinmesi işaretlere dokunmaz
ve `updateWindowSegments`in eşitleme zincirine girmez.

### Çizim — dördü de tasarımda çizili, hiçbiri uydurulmadı

Ölçüler tasarımın işaret varyantından (`Perde Olcu Ekrani.dc.html` satır
251-267, o pencerenin gövdesi 400x270) ve **gövdeye oranlanarak** alındı:

| İşaret | Anatomi | Satır |
|---|---|---|
| Kavis | `left/right:14 top:36 height:64`, `2px dashed primary`, aşağı kavis | 255 |
| Kalorifer payı | `left:60 width:96 height:38`, `2px` kutu, alt kenarsız, zemin `surface-alt` | 259 |
| Çentik | `right:78 width:70 height:24`, `2px` kutu, alt kenarsız, beyaz zemin | 262 |
| Eşik | Alt kenarda `height:9` taralı şerit, `text-secondary`, %65 opaklık | 265 |

- Kavis CSS'te `border-radius:0 0 180px 180px` + `border-top:none` ile
  çiziliyor; Skia'da aynı şeyi tek bir ikinci dereceden eğri (`quadTo`)
  anlatıyor. Kesikli çizgi `DashPathEffect` ile.
- Kalorifer payı ve çentik kutularının **alt kenarı çizilmez**
  (`border-bottom:none`) — o kenar zaten pencerenin alt kenarı, ikinci kez
  çizilirse kalın görünür.
- **İşaretler ürün katmanının ÜSTÜNE çizilir:** kalorifer payı ve çentik alt
  kenarın şeklini değiştiriyor; perdenin altında kalırlarsa görünmez olurlar.
- Etiketler (`KAVİS`, `KALORİFER`, `ÇENTİK`) Skia `Text` değil RN katmanında
  (§1). Eşiğin etiketi yok — tasarımda da yok.

**İki tasarım sapması, ikisi de cihaz doğrulamasından:** etiket puntosu 11-12
yerine **10**, ve kalorifer etiketi kutunun içinde değil **üstünde**. Sebep
aynı: tasarımın işaret penceresi 400px gövdeye çizilmiş, bizimki cihazda ~300dp;
şekiller oranlanınca küçülüyor ama sabit punto kutudan taşıyor. Metni kırpmak
(`KALORİFE…`) tercih edilmedi. Çentik etiketi zaten kutusunun üstündeydi; ikisi
artık aynı davranıyor.

### G7'de OLMAYACAK

İşaretin **yeri** seçilmiyor — konumlar tasarımın sabit oranları. İsterlerde
"çentik şurada" diye bir giriş yok; eklenirse scope creep olur. Şablona özel
geometri (kademeli basamak, köşe L) Faz 0 boyunca yazılmadı.

## 7k. G8 — Tuval kabuğu, zoom ve geri alma (sahibi kararı 2026-09-11)

**Bu bölüm kapsam genişlemesidir.** Sahibi Faz 0 kodu bittikten sonra tasarımla
karşılaştırıp dört eksik gördü ve ikisi isterler F0-1…F0-11'de yok:

| İstek | Durum |
|---|---|
| Tuval zemininde kılavuz ızgarası | Tasarımda vardı, uygulanmamıştı — görsel borç |
| "Pencere Ekle" tuvalin içinde duruyor, kendi şeridi olmalı | Tasarımda vardı, uygulanmamıştı — görsel borç |
| Zoom düğmeleri + iki parmak zoom + tek parmak kaydırma | §8'de "yapılmayacak" yazıyordu, **sahibi açtı** |
| Geri al / ileri al | İsterlerde YOK, **sahibi açtı** |

### Tuval kabuğu — tasarımda zaten vardı

- **Başlık şeridi** (tasarım satır 81-95): 64 yüksek, `surface-raised` zemin,
  altında `1px line-soft`, iç boşluk 20. Solda "Pencere Ekle" (48 yüksek,
  köşe 12, `primary`, 17/700), sağda geri al · ileri al (48x48, köşe 12,
  `1px line-strong`, beyaz) · `1x32` ayraç · "Ölçüler cm" (14/600).
  "Pencere Ekle" `CanvasContent`ten buraya taşındı; tuvale ait bir öğe gibi
  görünüyordu.
- **Kılavuz ızgarası** (tasarım satır 97): zemin `#F8FAFA`, ince **20px**
  `#EDF2F2`, kalın **100px** `#E3EAEA`. Tasarım dört `linear-gradient` ile
  çiziyor; RN'de karşılığı olmadığı için Skia çizgileri. **Izgara
  zoom'lanmaz**, görüntü alanına sabittir — tasarımda da kabın
  `background-image`'ı, içeriğin parçası değil. Zoom'lansaydı sonsuz tuval
  matematiği (kaydırma sınırları, kenarda biten çizgiler) gerekirdi.
- **Zoom kutusu** (tasarım satır 345-349): sağ altta `right:20 bottom:20`,
  dikey, beyaz, `line-strong` kenar, köşe 12; üç hücre 52x52: `+` · `−` ·
  `SIĞDIR`.

### Kilitli karar: tuval zoom'lanır, PENCERE ölçeklenmez

Sahibi "pencereleri de iki parmakla büyütelim mi, yoksa ekran mı zoom'lansın"
diye sordu ve kararı dev'e bıraktı. **Ekran zoom'lanır.**

Gerekçe §7e'nin mevcut kararının doğal devamı: pencereler birbirine göre
ölçeklenmiyor, çünkü 60 cm'lik bir pencere 400 cm'liğin yanında kutunun %15'i
olur ve sayıları 44dp dokunma hedefine sığmaz (F0-10). Pencereyi tek tek
parmakla küçültmek **aynı kuralı kullanıcının eliyle bozmak** olurdu — üstelik
geri dönüşü belirsiz bir durumda (pencere ne kadar küçüktü?). Tuval zoom'u ise
her şeyi birlikte ölçekler: uzaklaşınca genel görünüm, yaklaşınca dokunma
hedefi geri gelir.

### Neden `PanResponder`, `react-native-gesture-handler` değil

GH bir **native modül**; eklemek yeni bir Gradle derlemesi demek ve Faz 0'ın
geçerli development build'ini geçersiz kılar. `PanResponder` RN'in içinde ve
çok dokunuşu `nativeEvent.touches`tan okuyabiliyor. Dönüşüm `Animated.Value`
üzerinden uygulanıyor, böylece her karede React yeniden render olmuyor.

- Kaydırma **8dp eşiğinden sonra** başlar; altındaki hareketler dokunma
  sayılır ve ölçü kutularına gider (F0-10 bozulmasın).
- Zoom odak noktası korunur: `transformOrigin: 'top left'` + yeni öteleme
  `odak − k × (odak − öteleme)`.
- Ölçek sınırı `[0.5, 3]`.
- "SIĞDIR" içeriğin tamamını gösterecek ölçeğe iner ve ortalar; içerik zaten
  sığıyorsa 1'e döner (amaç "her şeyi göster", "ekranı doldur" değil).

**Cihazda doğrulanan kritik nokta:** `measureInWindow` native dönüşümü
GÖRÜYOR — zoom'luyken bir ölçü kutusuna dokunulduğunda tuş takımı doğru yerde
açılıyor. §7f'nin "konum hesaplanır, elle eşleştirilmez" kuralı zoom altında da
ayakta.

### Geri al / ileri al — anlık görüntü yığını

Sahibi "ikisini de tam yaz" dedi.

**Yaklaşım: anlık görüntü (snapshot), eylem başına ters işlem değil.** Domain'in
tamamı `rooms`ta ve Faz 0'da RAM'de/küçük; her eylem için ayrı bir "geri alma
işlemi" yazmak 12 eylem × 12 hata fırsatı demekti. Anlık görüntü tek bir yerde
doğru.

- Domain'i değiştiren **her** eylem `mutate()` sarmalayıcısından geçer; seçim
  eylemleri (`selectRoom`, `selectWindow`) geçmez — seçim geri alınacak bir şey
  değil.
- **Hiçbir şey değiştirmeyen eylem geçmişe yazılmaz.** Bunu mümkün kılan şey
  `preserveIdentity`: store'un bütün indirgeyicileri değişmeyen diziyi/ögeyi
  aynı referansla döndürüyor, `mutate` de `rooms` referansına bakıyor. Bu
  olmasaydı `array.map` her eylemde yeni dizi üretir ve "Geri Al" ustaya
  hiçbir şey olmamış gibi görünürdü (ör. ilk parçayı yukarı taşıma denemesi).
- **Seçim de anlık görüntüye giriyor:** "Odayı Sil"i geri almak o odayı
  yeniden SEÇMELİ, yoksa usta geri aldığı şeyi ekranda bulamaz.
- Yeni bir değişiklik ileri yığınını boşaltır.
- Geçmiş **50 adımla** sınırlı; en eski adım düşer.
- İleri düğmesi yapacak iş yokken tasarımın kendi ölçüsüyle soluklaşır
  (`opacity:.42`, tasarım satır 90) **ve dokunmayı kabul etmez**.

`preserveIdentity` ayrıca gereksiz render'ları da kesiyor — geri almanın yan
faydası.

### Düzeltilen görsel hata

Ürün katmanı etiketi (TÜL/FON) panelin **ortasında** duruyordu ve kavis
işaretinin "KAVİS" etiketiyle üst üste biniyordu (sahibinin işaret ettiği
"göze batan bozukluk", cihazda doğrulandı). Panel etiketleri panelin
üstünden **%18**'e alındı. Kutu etiketleri (stor/plise) ortada kaldı — onlar
kutunun içinde ve yatayda kavis etiketiyle çakışmıyorlar.

### G8'de OLMAYACAK

Kaydırma sınırı yok (içerik görüntü alanından çıkarılabilir; "SIĞDIR" geri
getirir). Zoom seviyesi kalıcı değil (Faz 0'da kalıcılık yok). Pencereyi
parmakla taşıma/yeniden boyutlandırma yok — yukarıdaki kilitli karar.

## 7l. G9 — Görsel düzeltmeler (sahibi işaret etti 2026-09-11)

Yeni işlev YOK. Sahibinin ekran görüntüsünde gördüğü üç bozukluk. Önceki
session üçüne de başlamış, yarıda kesilmiş: değişiklikler çalışma ağacında
commit edilmemiş duruyor ve `tsc` kırık. **Dev sıfırdan yazmaz; mevcut
diff'i (`git diff`) okur, doğrular, eksiğini tamamlar.**

### 1. Üst şerit yüksekliği — diff'te tamam, yalnız doğrula

`MeasurementScreen` üst şeridi `minHeight: TOUCH.buttonMin` (52) yerine
`height: 68` (tasarım satır 33). 40'lık kehribar "N ölçü eksik" hapı
şeride sıkışıp ekranın üstüne yapışık görünüyordu.

### 2. Pencere hattı — diff'te tamam, yalnız doğrula

`WindowOutline` her kenarı ayrı `Line` yerine **tek `Path`** ile çizer
(gövde: sol+alt+sağ bir yol; ⊓ parçalar ikinci yol), `strokeJoin="miter"`.
Sebep: `Line` düz uçla bitiyor, köşede kalınlık kadar çentik kalıyordu.
Parça sınırları `segmentBoundaries` (n parça → n+1 x değeri); 2px boşluk
payı **yalnız iç sınırlara** uygulanır, ilk parçanın sol ve son parçanın
sağ duvarı gövde kenarıyla aynı x'te. Parçasız pencerede liste boş, üst
kenar çizilmez. `EDGE_STUB_GAP` hâlâ `WindowOutline`'da kullanılıyor mu
kontrol et; kullanılmayan export bırakma.

### 3. Seçim çerçevesi payı — YARIM, tamamlanacak

Çerçeve şu an pencere kutusunun tam kenarına oturuyor, toplam etiketine ve
ölçü çiplerine değiyor. Tasarım (`Perde Olcu Ekrani.dc.html` satır 234)
400px genişliğindeki kutuyu şu payla sarıyor:

| kenar | tasarım | oran (kutu genişliğine) |
|---|---|---|
| sol / sağ | 20px | 20/400 |
| üst | 40px | 40/400 |
| alt | 30px | 30/400 |

**Kural 7 (piksel sabitli yerleşim yok):** pay sabit dp değil, `boxWidth`
× oran. Tek bir `SELECTION_INSET` sabiti YANLIŞ (tasarım asimetrik); oranlar
adlı bir sabit nesnede, kaynak satırıyla yorumlanır. Çerçeve kutunun
**sağındaki yükseklik sütununu da** kapsar — bizim kutumuz sütunu zaten
içeriyor (tasarım satır 291'deki `right:-84` sütun kutu dışında olduğu
içindi, burada geçerli değil).

Taşma: pay tuval iç boşluğundan (`CANVAS_PADDING`, üst 56/1024 · sol 36/1366)
ve pencereler arası aralığın yarısından (48/1366) küçük kalmalı, yoksa
çerçeve kırpılır ya da komşu pencereye biner. Tipik 16:10 tablette sığıyor;
dev hesabı commit gövdesine yazar, PM cihazda doğrular. Üst üste binme ya da
kırpılma görülürse dev değer uydurmaz, PM'e döner.

### G9b — PM cihaz doğrulamasında bulunan iki kusur (2026-09-14, `f3fb637` sonrası)

Seçim çerçevesi cihazda doğru (tasarımla uyumlu, kırpılma/binme yok). Diğer
ikisi ekranda **düzelmemiş**:

**a) Hap hâlâ şeridin tepesinde.** Kök neden yükseklik değil:
`MissingSummary.tsx`'teki `self-start`, üst şeridin `flex-row items-center`
hizasını eziyor (satır yönünde `self-start` = dikeyde üste yapış). 68
yükseklik kalır; `self-start` kaldırılır. Başka bir üst şerit düzeni
değişikliği yapılmaz.

**b) ⊓ parçalar arasındaki boşluk görünmüyor.** Gövde kapalı kutu gibi
okunuyor, parça geçişinde yalnız ~4px'lik siyah bir çentik var. Kök neden:
boşluk payı çizgi **merkezleri** arasında uygulanıyor; 2px'lik hat her yana
1px taştığı için 2px boşluğu tamamen kapatıyor. Tasarımda (satır 119)
parçalar `box-sizing:border-box` kenarlıklı kutular, `gap:2px` kenarlıkların
**dış yüzleri** arasında. Doğru kural: iç sınırda sol parçanın sağ duvar
merkezi `sınır − GAP/2 − STROKE/2`, sağ parçanın sol duvar merkezi
`sınır + GAP/2 + STROKE/2`. Dış duvarlar gövde kenarıyla aynı x'te kalır
(gövde merkezi zaten `STROKE/2` içeride, dış yüzler hizalı). Bu hesap saf
fonksiyona çıkarılır ve test edilir: (1) iç sınırda görünür boşluk = GAP,
(2) dış duvarlar gövde kenarına eşit, (3) parçasız → boş, (4) çok dar
parçada ters aralık üretilmez.

### G9'da OLMAYACAK

Köşe tutamakları (§7g kararı duruyor). Başka görsel ayar — sahibinin
işaret etmediği bir şey "bu arada" düzeltilmez, PM'e not olarak bildirilir.

## 7m. G10 — Tuval davranışı, silme, paneller, üst bar (sahibi kararı 2026-09-14)

**Bu bölüm kapsam genişlemesidir** (G8 gibi). Sahibi cihaz ekranını
kullanırken istedi; üç soruda seçeneklerden seçti. Aşağıdaki kararlar
§7b, §7b-2 (G1c), §7c ve §7k'nin ilgili satırlarını **ezer**; ezilen yer
her alt başlıkta yazılı.

Alt görevler **sırayla**, her biri **ayrı commit**. Birinin yarısında
contract'la çelişki çıkarsa dur, PM'e dön; sonrakine geçme.

### G10a — İki görsel kusur (PM cihaz taramasında buldu)

1. **Pencere kutusu gereğinden küçük.** `LAYOUT.windowBox.ratio = 390/1366`
   tasarımın **tüm ekran** genişliğine oran, ama `CanvasContent` onu orta
   sütunun genişliğine (`wrapSize.width`) uyguluyor. 1280dp tablette ham
   değer 215 çıkıp `min` 270'e kırpılıyor; doğrusu ~365. Düzeltme: taban
   `useWindowDimensions().width`. Yan etki istenen bir şey: paneller
   kapanınca (G10e) pencere boyu değişmez, yalnız yer açılır. G9'daki seçim
   çerçevesi payı `boxWidth`'e oranlı, kendiliğinden büyür. Taşma hesabını
   1280x800 dp ve `max` 510 için yeniden yap, commit gövdesine yaz.
2. **Satır içi metin alanı klavye kapanınca odakta kalıyor.** "Oda Ekle"
   sonrası geri tuşuyla klavye kapatılınca başlık seçili (vurgulu) kalıyor,
   çünkü `TextInput` blur olmuyor. Kural: satır içi ad alanları
   `Keyboard` `keyboardDidHide` olayında blur olur ve düzenleme commit
   edilir. Bu kural G10d'deki yeni alanlara da uygulanır.

### G10b — Geri al / ileri al yalnız oda içinde çalışır (§7k'yi ezer)

Sahibi: *"oda ekleme çıkarmayı etkilemesin, oda içindeki pencere, perde,
ölçüler etkilensin, tamamen tuval özelinde çalışsın."*

- Geçmiş **oda başına** tutulur (`historyByRoom: Record<roomId, {past,
  future}>` ya da eşdeğeri). Anlık görüntü = o odanın `Room` nesnesi +
  `selectedWindowId`.
- Geri/ileri **yalnız seçili odanın** yığınında çalışır. A odasında geri al,
  B odasındaki değişikliği asla geri almaz. Oda değiştirip dönünce o odanın
  geçmişi yerinde durur.
- **Geçmişe GİRMEYEN oda düzeyi eylemler:** `addRoom`, `removeRoom`,
  `renameRoom`, `selectRoom`, dosya adı (G10d). Oda silinince o odanın
  geçmişi de silinir. **Oda silme artık geri alınamaz**, bu yüzden
  G1c'nin iki adımlı onayı korunur (G10c).
- Oda içindeki bütün eylemler (pencere ekle/sil/taşı, parça, ölçü, perde,
  işaret) geçmişe girer. §7k'nin kuralları aynen sürer: no-op yazılmaz,
  50 adım sınırı **oda başına**, yeni değişiklik ileri yığınını boşaltır.
- Düğmelerin etkinliği seçili odanın yığınından okunur. Oda seçili değilse
  ikisi de pasif.
- Mevcut geçmiş testleri bu modele göre güncellenir. Yeni testler: iki oda
  arasında izolasyon; oda ekle/sil/yeniden adlandır geçmişe yazmıyor; silinen
  odanın geçmişi gidiyor.

### G10c — Pencere silme, oda silme, kalem yalnız ad (§7b-2'yi ezer)

**Pencere silme (yeni, daha önce hiç yoktu).** Tasarımdaki yerinde: sağ
panelin başlık satırı (satır 361-365). 56 yükseklik, iç boşluk `0 14 0 30`,
altta `1px` ayraç. Solda seçili pencerenin adı (20/700, "Pencere N",
sıra numarasından). Sağda 44x44 çöp kutusu düğmesi: köşe 10, kenar
`#EBD3D3`, zemin `#FDF5F5`, ikon `#B3453F`. Bu renkler için
`tailwind.config.js`'te tehlike tonu token'ı yoksa tasarım hex'iyle eklenir
(§4b: hex bileşene yazılmaz). İkon `MaterialIcons` `delete`.
- Dokununca `Alert`: başlık "Pencereyi Sil", metin pencerenin **ve içindeki
  ölçülerin/perdelerin** gideceğini söyler. Seçenekler "Sil" (destructive) ·
  "Vazgeç".
- Silme **geri alınabilir** (oda içi eylem, G10b). Silinince seçim kalkar.
- Store: `removeWindow(windowId)`, `preserveIdentity` kuralına uyar, testli.

**Oda silme, üst barda** (G10d). "Odayı Sil" düğmesi: 48 yükseklik, köşe
12, pencere silmeyle aynı tehlike tonu, `delete` ikonu + metin. **G1c'nin
iki adımlı onayı aynen taşınır**; metin oda ve içindeki ölçülerin gideceğini
söyler. Artık geri alınamadığı için onay metnine bu da eklenir.

**Kalem yalnız ad düzenler.** Sahibi: *"Oda listesindeki kalem ikonu sadece
başlık düzenleme olsun."* G1c'nin üç seçenekli `Alert`i kalkar. Kaleme
dokunmak odayı seçer ve o satırı doğrudan ad düzenleme moduna alır (G10d).

**Sahibi kararı 2026-09-14 (kapandı):** "Odayı Sil" **üst barda kalır**. PM
önerisi (seçili oda satırına taşımak) reddedildi; yeniden açılmaz.

Uzun basma ile silme **eklenmez**. Sahibi uzun basmayı beklediğini söyledi,
ama iki görünür düğme bu ihtiyacı karşılıyor. Gizli bir jest ikinci bir yol
olup keşfedilemez kalırdı.

### G10d — Üst bar ve dosya adı (§7c'yi kısmen ezer)

~~Sahibi seçti: düzenlenebilir dosya adı.~~ **Aynı gün düzeltildi:** sahibi
"ölçü ekranında sipariş oluşmaz, o başka ekranın işi; temsili başlık
yazdıralım" dedi. Başlık **temsili ve salt okunur**. Sipariş akışı ekranları
(sıradaki iş, bkz. §7n) gelince gerçek siparişe bağlanacak. Tasarımın üst
barı (satır 35-52) geri geliyor.

- **68 yükseklik**, zemin beyaz (`surface`), altta `1px line-strong`, iç
  boşluk yatay 20. Tam genişlik: üç panelin **üstünde**, sol paneli de
  kapsar.
- **Sol blok**, dikey, aralık 1, **dokunma yok**:
  - Müşteri adı: 22/700, tasarımın örneği **"Kazım Yıldırım"** (satır 41).
    Tek bir açıkça geçici işaretli sabitten gelir
    (`demoOrderContext.ts` ya da eşdeğeri). Store'a girmez.
  - Alt satır: `Ölçü alınıyor · {seçili oda adı}` (13/500, `text-muted`).
    Oda seçili değilse yalnız "Ölçü alınıyor".
- **Sağ blok**, yatay, aralık 12: "N ölçü eksik" hapı (`MissingSummary`,
  değişmeden taşınır) · "Odayı Sil" düğmesi (G10c). Oda seçili değilse
  ikisi de görünmez.
- **Yok:** geri oku (gidilecek ekran henüz yok), çevrimdışı rozeti (senkron
  yok, yalan olurdu), "Siparişi Tamamla" (sipariş akışıyla gelecek).

**Oda başlık şeridi kalkar, oda adı listede düzenlenir** (§7b'yi ezer). Üst
bar gelince oda adı iki yerde görünecekti. §7c'nin kuralı "düzenlenebilir
olan kazanır" diyor. Sahibinin kalemi "ad düzenleme" yapması, düzenlenebilir
yeri listeye bağlıyor. Bu yüzden:
- `MeasurementScreen`'deki 68'lik oda şeridi (`RoomTitle` + hap) kaldırılır.
  Dikey alan değişmez: 68 üst bar + 64 tuval başlığı.
- Oda satırı düzenleme modunda `TextInput` olur (aynı satır yüksekliği).
  Blur, gönder ya da klavye kapanınca commit edilir (G10a-2). Boş ad
  `Oda N`'e döner (G1b kuralı).
- "Oda Ekle" sonrası **yeni satır** otomatik odaklanır, metin baştan sona
  seçili gelir (G1b'nin cihaz bulgusu: ilk tuş vuruşu eski ada eklenmesin).
  Kalemden girilen düzenlemede metin seçili gelmez.
- `RoomTitle.tsx` artık kullanılmıyorsa silinir, ölü dosya bırakılmaz.

**Sonraya not:** §7c'nin iki açık sorusu (`siparis`in adı yok; müşteri →
sipariş iki seviye mi, ustanın "dosya"sı tek seviye mi) sipariş akışı
ekranları yazılırken kapanmak zorunda. Temsili başlık bu soruları
cevaplamıyor, yalnız yer tutuyor.

### G10e — Sol ve sağ panel açılıp kapanır

Tasarımda sağ panel için var ("Panel Kapalı" varyantı, satır 355-357,
910-913). Sol panel aynı desenle aynalanır.
- **Tutamak:** 36x56, köşe 10, beyaz, `1px line-strong`, hafif gölge.
  Panelin tuvale bakan kenarının üst kısmında (tasarımda `top:16`), kenarı
  18 taşacak şekilde ortalanmış. İkon `MaterialIcons` `chevron-left` /
  `chevron-right`: açıkken panelin kapanacağı yönü, kapalıyken açılacağı
  yönü gösterir (§4b: `›` karakteri kullanılmaz).
- **Tasarımdan sapma:** tasarımda kapalı panelin tutamağı ekran kenarında
  yarı yarıya dışarıda kalıyor (18 görünür). Bu 44dp hedefini bozar (F0-10).
  Kapalıyken tutamak **tamamen ekranda** durur, dokunma hedefi en az 44x56.
- Kapalı panelin genişliği 0. Tuval kalan alanı doldurur, pencere boyu
  değişmez (G10a-1). Animasyon zorunlu değil; eklenirse 200ms'yi geçmez ve
  native modül gerektirmez.
- Durum UI durumudur: RAM, geçmişe girmez, varsayılan ikisi de açık.
- Tuş takımı ve seçiciler panel durumundan etkilenmemeli (`measureInWindow`
  zaten gerçek konumu okuyor). Cihazda PM doğrular.

### G10f — Seçili pencereyi sürükleyip taşıma (§7k kilitli kararını ezer)

§7k "pencereyi parmakla taşıma yok" diyordu. Sahibi açtı: *"hangisini
seçtiysem o hareket etsin."* §7k'nin asıl gerekçesi (pencereyi tek tek
**ölçeklemek** F0-10'u bozar) hâlâ geçerli. **Ölçekleme yine yok, yalnız
konum.** Kural 3 de bozulmuyor: taşıma bir çizim değil, pencerenin tuvaldeki
yeri. Ölçüler ve şablon aynen parametrik kalıyor.

- **Sahibinin bulduğu kök neden (2026-09-14).** Kaydırma/zoom jesti şu an
  bütün tuval görüntü alanına değil, **pencereleri saran içerik
  kapsayıcısına** bağlı. Sonuç: kapsayıcı dışındaki boş alana dokunup
  sürüklemek hiçbir şey yapmıyor. Kapsayıcıya denk gelen hareket ise bütün
  pencereleri birlikte kaydırıyor; usta bunu "pencereyi taşıyorum ama hepsi
  gidiyor" diye yaşıyor. **Düzeltme:** jest yakalayıcı, ızgaranın çizildiği
  **tüm görüntü alanına** (tuval başlık şeridinin altı, zoom kutusu hariç)
  bağlanır. İçerik kapsayıcısı dokunma yakalamaz. Hangi pencerenin üstünde
  başladığı dokunma noktasından, pencerelerin mutlak konumlarıyla hesaplanır
  (saf fonksiyon, testli: zoom/ötelemeyle dönüştürülmüş nokta → pencere id ya
  da `null`).
- **Jest ayrımı.** Seçili pencerenin üstünde başlayan tek parmak hareketi
  8dp eşiğini geçince **yalnız o pencereyi** taşır. Seçili olmayan
  pencerenin ya da boş alanın üstünde başlayan hareket tuvali kaydırır
  (mevcut G8 davranışı). İki parmak her zaman zoom. Eşiğin altı dokunmadır:
  ölçü kutuları ve pencere seçimi bozulmaz (F0-10).
- **Konum veri, geri alınabilir** (sahibi seçti). `Window`'a
  `canvasPosition: { x: number; y: number }` eklenir. Değer **pencere kutusu
  genişliği biriminde**, tuval içeriğinin sol üst köşesinden (iç boşluk
  sonrası) ölçülür. Kural 7: dp saklanmaz, farklı tablette aynı yerleşim
  çıkar. Bu **veri modeli değişikliği** ve sahibi onayladı. §2b eşleme
  tablosuna Faz 1 için not düşülür.
- **Yerleşim flex'ten mutlak konuma geçer.** Pencereler `canvasPosition ×
  boxWidth` ile mutlak konumlanır. Yeni pencere en sağdaki pencerenin sağına,
  tasarımın aralığıyla yerleşir: `x = maxRight + 96/390`, `y = 0`. İlk pencere
  `(0, 0)`. Bu hesap saf fonksiyon, testli. Şablon seçicinin yaptığı ekleme
  bu fonksiyonu kullanır.
- **Geçmişe tek kayıt.** Sürükleme sırasında konum yerel `Animated` değerde
  tutulur, her karede store'a yazılmaz. Parmak kalkınca tek
  `moveWindow(windowId, position)` çağrılır. Hareket eşiği geçmediyse çağrı
  yok (no-op kuralı).
- **Zoom altında doğru.** Parmak deltası geçerli ölçeğe bölünür, pencere
  parmağın altında kalır.
- Çakışma engeli yok, mıknatıs/ızgaraya yapışma yok, sınır yok (uydurulmaz).
  Seçili pencere diğerlerinin **üstünde** çizilir.
- "SIĞDIR" içerik sınırını pencerelerin **gerçek konumlarından** hesaplar.
- Tuş takımı konumu (`measureInWindow`) taşınan pencerede de doğru olmalı.
  Cihazda PM doğrular.
- Testler: `nextWindowPosition` (boş oda, tek pencere, taşınmış pencereler
  arasında en sağ), `moveWindow` geçmişe tek adım, aynı konuma taşıma no-op.

### G10g — PM cihaz doğrulamasında çıkan dört kusur (2026-09-14, `e6e6aa7` sonrası)

Cihazda doğrulanan: boş alandan ve seçili olmayan pencereden sürükleme
tuvali kaydırıyor. Geri al oda içinde doğru adımı alıyor, kaydırma geçmişe
girmiyor. Oda Ekle sonrası satır seçili odaklanıyor, klavye kapanınca blur
oluyor. Paneller kapanıyor, kapalı tutamak ekranda. Pencere kutusu doğru boyda.
Silme düğmeleri yerinde. **Aşağıdaki dördü düzelmedi ya da yeni çıktı.**

**1. Seçili pencere sürüklenmiyor, bütün tuval kayıyor (G10f'nin ana
isteği).** Pencere 2 seçiliyken gövdesinin ortasından yatay sürükleme iki
pencereyi birlikte kaydırdı. Hiç `moveWindow` yazılmadı; geri al sonraki
adımda pencere eklemeyi geri aldı. **PM'in kök neden hipotezi:**
`onStartShouldSetPanResponder`'da kaydedilen `locationX/Y`, RN'de dokunulan
**en derindeki öğeye** göre geliyor, yakalayıcı View'a göre değil. Boş alanda
ikisi aynı olduğu için kaydırma doğru çalışıyor. Pencerenin üstünde ise nokta
pencere içi koordinat oluyor ve `hitTestWindow` yanlış sonuç veriyor.
**Düzeltme yönü:** `pageX/pageY` kullanılır, görüntü alanının pencere
koordinatındaki kökeni (`measureInWindow`, düzen değişince ve panel
açılıp kapanınca yeniden ölçülür) düşülür. Dev önce hipotezi doğrular
(ör. geçici `console.log` ile iki değeri karşılaştırır, commit'e girmez).
Hipotez yanlışsa gerçek nedeni bulur, düzeltmeden önce PM'e yazar. Test:
dönüşüm saf fonksiyon (sayfa noktası + görüntü alanı kökeni + öteleme +
ölçek → içerik noktası).

**1b. Hipotez çürüdü, gerçek kök neden (dev doğruladı, PM onayladı).**
`locationX/Y` doğru geliyor. Asıl sorun başka: dokunma pencerenin kendi
`Pressable`'ında başlayınca responder'ı o `Pressable` alıyor ve ata View'ın
`onStartShouldSetPanResponder`'ı **hiç çağrılmıyor**. Başlangıç noktası
kaydedilmiyor, `onMoveShouldSetPanResponder`'da isabet testi yapılamıyor,
mod `pan`'a düşüyor. **Onaylanan düzeltme:** başlangıç noktası start
el sıkışmasına bağlı olmaz. `onMoveShouldSetPanResponder`'da
`gestureState.x0/y0` (dokunmanın başladığı ekran noktası; eşik aşılana kadar
kayan güncel nokta değil) alınır. Görüntü alanının `measureInWindow` kökeni
düşülür, zoom/öteleme tersine çevrilir, `hitTestWindow` çağrılır. Start
handler'daki `grantOrigin` kaydı kaldırılır; ölü yol bırakılmaz. Dönüşüm saf
fonksiyon + test. Mevcut davranışlar bozulmaz: seçili olmayan pencereden ve
boş alandan kaydırma, dokunma ile pencere seçimi, ölçü kutusuna dokunma
(F0-10).

**1c. "1b" da çalışmadı — PM hatası, düzeltilmiş yön (2026-09-14).**
Dev cihazda ve RN kaynağında (`PanResponder.js` 296-308, 466-472) doğruladı:
`gestureState.x0/y0` yalnız `onResponderGrant`'te doluyor. Karar anında
(`onMoveShouldSetPanResponder`) değeri **0**. PM onu dokunmanın başladığı nokta
sanıp onaylamıştı. Değişiklik geri alındı, commit yok.
**Yeni yön:** başlangıç noktası RN'in responder'dan bağımsız tuttuğu dokunma
geçmişinden okunur: `evt.touchHistory.touchBank[<aktif dokunma>]`'nın
`startPageX/startPageY`'si (tek dokunmada
`touchHistory.indexOfSingleActiveTouch`). **Önce ölçülür, sonra yazılır:**
dev geçici log ile karar anında bu değerin dolu ve dokunma noktasıyla uyumlu
olduğunu cihazda gösterir. Uyumsuzsa yedek yol `touch.pageX − gestureState.dx`
(dev'in önerisi; `dx` karar anında doğru, 8dp eşiği ona dayanıyor). İkisi de
tutmazsa dev durur. Geri kalanı "1b" gibi: kök düşülür, ters dönüşüm, isabet
testi, saf fonksiyon + test, `grantOrigin` kaldırılır.

**2. Panel tutamakları tuval başlığındaki öğelerin üstüne biniyor.** Açıkken
sol tutamak "Pencere Ekle"ye yapışık, sağ tutamak "Ölçüler cm"yi kesiyor.
Kapalıyken sol tutamak "Pencere Ekle"nin üstünde, sağdaki "cm"yi örtüyor.
Tasarım bunu çözmüş: "Ölçüler cm"nin `padding-right:34px`'i (satır 94) tutamağa
yer bırakmak için var. **Kural:** tuval başlığının tutamak tarafındaki iç
boşluğu, tutamağın başlığa taşan genişliği + 16 olur. Sağda tasarımdaki
20 + 34 = 54 bu kuralı zaten karşılıyor. Sol aynalanır (sapma: tasarımda sol
tutamak yok). Kapalı panelde tutamak 36'nın tamamıyla içeri girdiği için
boşluk o duruma göre hesaplanır; açık/kapalı iki durumda da hiçbir öğe
tutamağın altında kalmaz. Değerler `layout.ts`'te adlı sabit.

Sahibi ekran görüntüsüyle ayrıca teyit etti (2026-09-14): *"solda tutamak
yanındaki butona yapışık, sağdaki soldaki yazıya yapışık, iyi durmuyor."*
Sahibi ayrıca **panellerin varsayılan olarak açık** olmasını istedi. G10e
bunu zaten yazıyor; PM test sırasında kapatıp bıraktığı için ekranda kapalı
gördü. Kural değişmez: uygulama açılışında ikisi de açık (ek iş yok).

**3. Yeni pencere görünen alanın dışına yerleşiyor.** Paneller açıkken (orta
sütun ~755dp) iki pencere (365 + aralık + 365) sığmıyor, ikinci pencere sağ
kenardan kesiliyor. Usta "Pencere Ekle"ye basınca pencereyi göremeyebilir.
**Kural:** pencere eklendikten sonra yeni pencerenin kutusu (seçim payı dahil)
görüntü alanında tam görünmüyorsa görüntü **kaydırılır, zoom değişmez**.
Yeni pencere görüntü alanına sığıyorsa tamamı görünecek en küçük kaydırma
yapılır. Sığmıyorsa sol üst köşesi iç boşlukla görünür yapılır. Saf fonksiyon,
testli (zaten görünüyor → kaydırma yok; sağda taşıyor → minimum sola
kaydırma; hiç sığmıyor → sol üst hizası). Geri al ile gelen pencere için
uygulanmaz, yalnız ekleme eyleminde.

**4. Müşteri adı 22 değil ~17 çiziliyor.** `TopBar`'da `AppText
variant="body"` sınıfı `text-base`, `className` ise `text-[22px]` taşıyor;
ekranda `text-base` kazanıyor. Aynı desen `PropertiesPanelHeader`'da
`text-xl` ile doğru çiziliyor. Dev nedenini bulur (NativeWind'de aynı
özelliği taşıyan iki sınıfın öncelik sırası). Sorun sistematikse `AppText`
düzeyinde düzeltir, ör. `className` boyut taşıyorsa varyantın boyut
sınıfını eklememek. **Yeni bağımlılık eklenmez.** Düzeltmeden sonra
`text-[..px]` kullanan diğer `AppText` çağrılarının etkilenip etkilenmediği
listelenir (`grep`).

### G10h — Oda yokken boş ekran (sahibi kararı 2026-09-14)

Sahibi: *"Hiç oda yoksa sağ ve sol sidebar olmasın, sadece header olsun;
Pencere Ekle vs. olmasın çünkü ortada oda yok. Ortada Oda Ekle butonu olsun.
Oda eklenince tuval ve sidebarlar görünecek."*

Sahibi ayrıca şu hâli **onayladı** (değiştirilmez): üst bar çalışma alanının
adı + altında oda adı; yeni oda eklenince sol listede ad alanına otomatik
odak.

**Tasarımda boş durum yok** (11 varyantın hepsinde oda var). Değerler
tasarımın kendi öğelerinden alınır, yeni görsel dil uydurulmaz (kural 8).

- **Oda sayısı 0 iken ekranda yalnız şunlar olur:**
  - Üst bar (G10d). Sol blok müşteri adı + "Ölçü alınıyor" (oda adı yok).
    Sağ blok boş: hap ve oda silme görünmez.
  - Üst barın altındaki alanın tamamı tuval zemini (`#F8FAFA`, ızgara **yok**:
    ızgara çizim alanının işareti, çizilecek bir şey yok). Tam ortada dikey
    blok: kısa açıklama "Henüz oda eklenmedi." (15/500, `text-muted`), altında
    12 boşluk, altında **"Oda Ekle"** butonu.
  - Buton sol paneldeki "Oda Ekle"nin görsel dilinde (tasarım satır 74):
    54 yükseklik, köşe 12, `2px dashed #9CBDB9`, zemin `#F1F8F7`, metin
    `#0B5D56` 17/700, `+` yerine `MaterialIcons` `add` (§4b). Genişlik
    sabit değil: sol panelin "Oda Ekle" genişliğiyle aynı oran
    (`LAYOUT.roomList`). Token yoksa tasarım hex'iyle eklenir.
- **Görünmeyenler:** sol panel, sağ panel, iki tutamak, tuval başlık şeridi
  ("Pencere Ekle", geri/ileri, "Ölçüler cm"), zoom kutusu, "N ölçü eksik".
  Render edilmezler; gizli ama yer kaplayan öğe bırakılmaz.
- **Butona basınca:** mevcut `addRoom` akışı aynen çalışır (G1b): `Oda 1`
  oluşur ve seçilir. Tam ekran düzen gelir, iki panel **açık** (G10e
  varsayılanı). Sol listedeki yeni satır otomatik odaklanır, metin seçili gelir.
  Klavye açılır.
- **Son oda silinince** ekran bu boş duruma döner. Panel açık/kapalı durumu
  sıfırlanır: bir sonraki oda eklendiğinde ikisi yine açık gelir.
- Boş durum ile tam düzen arasındaki karar tek yerde, oda sayısından
  türetilir (`rooms.length === 0`); ayrı bir bayrak tutulmaz.

### G10i — İki gerileme (2026-09-14, `b40bb1d` sonrası)

PM cihazda doğruladı: boş ekran G10h'ye uygun; müşteri adı 22; tutamaklar
tuval başlığına binmiyor. Aşağıdaki ikisi bozuk.

**1. Ölçü silinince boş kutunun kenarlığı bozuluyor (sahibi buldu).** Adımlar:
bir genişliğe ölçü gir (kutu dolu stile geçer) → kutuya dokun → tuş takımında
"Sil" → kutu kehribar `?` olur ama kenarlığı bozuk: kenar kalınlıkları
eşit değil, üst kenar ince ya da yok gibi. Hiç ölçü girilmemiş boş kutu
doğru. **PM kök neden tespiti:** `MeasurementChip` dolu durumda inline
`borderBottomWidth/Color` (ya da `Left`) + `elevation`/`shadow*` veriyor.
Boş duruma geçerken bunları `undefined` yapıyor ya da hiç vermiyor. Android
native görünümde **kaldırılan stil özelliği sıfırlanmaz, eski değer kalır**.
Sonuç: dolu hâlin kenar genişlikleri ve gölgesi kehribar kutuya taşınıyor.
**Kural:** durum değişince görünümü değişen her kenar özelliği iki durumda da
**açıkça** verilir. Dört kenarın `border{Top,Right,Bottom,Left}Width`'i ve
rengi, `elevation` (boşta 0), `shadowOpacity` (boşta 0). `undefined` ile
"kaldırma" yapılmaz. className ile inline stil aynı özelliği paylaşmaz; kenar
kalınlık/renkleri tek kaynaktan (inline) gelir. `key` ile yeniden mount
etmek çözüm olarak **kabul edilmez**: belirtiyi saklar, kuralı kurmaz.
Dev önce hatayı cihazda yeniden üretir, düzeltmeden sonra aynı adımlarla
genişlik ve yükseklik kutusunda doğrular. Aynı "undefined ile stil kaldırma"
deseni başka component'lerde varsa (`grep`) listeler, aynı kuralla düzeltir.

**2. Boş ekrandan ilk oda eklenince klavye açılmıyor.** Adımlar: uygulama
açılışı (oda yok) → ortadaki "Oda Ekle" → tam düzen geliyor, yeni satır bir
an seçili vurgulu görünüyor ama klavye açılmıyor
(`dumpsys input_method`: `mInputShown=false`). ~4 sn sonra satır
düzenleme modundan çıkmış. Aynı anda ekranda LogBox uyarısı ("Open debugger
to view warnings"). G10d'de sol panelin "Oda Ekle"sinden bu akış klavyeyi
açıyordu. **Muhtemel ilgili yerler** (PM hipotezi, doğrulanmadı): G10h'de boş
ekran → tam düzen geçişi, `TextInput` mount olmadan odak isteği ya da
G10a'nın `keyboardDidHide` blur'ü yanlış anda tetikleniyor. Dev önce
`adb logcat -s ReactNativeJS` ile uyarıyı okur ve nedeni bulur. Düzeltme
iki yolda da çalışmalı: boş ekrandaki "Oda Ekle" ve sol paneldeki "Oda Ekle"
(ikinci oda). Klavye açılır, metin seçili gelir.

### G10j — Tuş takımında "Sil" görünmüyor + ızgara tuvalle hareket eder (sahibi 2026-09-14)

PM cihazda doğruladı (`2fca364` sonrası): G10i-1 kenarlık, G10i-2 klavye,
G10g-1 seçili pencere sürükleme + geri al. Hepsi tamam.

**1. "Sil"e basınca tuş takımı eski değeri göstermeye devam ediyor (sahibi
buldu).** Adımlar: ölçüsü `20` olan kutuya dokun → "Sil". Store'da değer
`null` oluyor (kutu kehribar `?`'e dönüyor), ama tuş takımının göstergesi hâlâ
soluk `20` gösteriyor ve ipucu "hiçbir şey yazmadan Tamam'a basarsanız
mevcut değer korunur" diyor. Usta silindiğini anlamıyor. **Kök neden:**
`NumericKeypad` göstergesi boş girişte `currentValue` prop'unu referans
olarak basıyor. Bu değer açılış anındaki değer olarak kalıyor, "Sil"den
sonra güncellenmiyor. **Kural:** gösterge ve ipucu alanın **canlı** değerini
yansıtır. "Sil"den sonra tuş takımı tasarımın boş durumuna geçer (satır
740-747): kehribar `?` (44/700, `eksik` rengi), ipucu "Boş bırakılan ölçüler
soru işareti olarak işaretlenir, sonra doldurabilirsin.", kehribar ipucu
rengi. Tuş takımı açık kalır; usta yeni değer yazabilir ya da Tamam'la
kapatır. Tamam boş girişte değeri korur (G4b), korunan değer artık `null`.
Karar mantığı (hangi gösterge, hangi ipucu) saf fonksiyona çıkar, testlenir:
dolu alan + boş giriş → soluk değer + "korunur"; "Sil" sonrası → `?` + boş
ipucu; yazılmış giriş → giriş.

**2. Kılavuz ızgarası tuvalle birlikte hareket eder ve ölçeklenir (§7k'nin
"ızgara zoom'lanmaz, görüntü alanına sabit" kararını ezer).** Sahibi: *"ekranı
hareket ettirirken ekranın hareket ettiği anlaşılmıyor; Figma'daki gibi arkadaki
kılavuz çizgileri de hareket etse."* Gerçekten de pencere taşırken pencere
hareket ediyor, ızgara sabit. Tuvali kaydırırken ise **her şey** kayıyor ama
sabit ızgara hareket hissini yok ediyor. İki jest aynı görünüyor. PM kararı:
evet. §7k'nin gerekçesi "sonsuz tuval matematiği" idi, ama ızgara için bu
matematik tek satır: çizgi konumu = `(öteleme mod aralık)` + k × aralık.
- Aralıklar ölçekle çarpılır: ince `20 × scale`, kalın `100 × scale`.
  Başlangıç ofseti `translate mod (aralık × scale)`. Çizgi kalınlığı ve
  rengi **ölçeklenmez** (1dp, mevcut renkler).
- Ölçek sınırı `[0.5, 3]` → ince aralık 10…60dp. Gizleme eşiği gerekmez.
- Hareket her karede React render'ı tetiklememeli (§7k: dönüşüm
  `Animated` üzerinden). Izgara Skia'da; öteleme/ölçek değerinin Skia'ya
  nasıl aktarılacağına dev karar verir. Native modül eklenmez
  (Reanimated/Skia `useSharedValue` hattı yeni bağımlılık istiyorsa kullanılmaz,
  PM'e dönülür). Kaydırma sırasında ızgaranın takılması kabul edilmez; dev
  cihazda sürükleyerek bakar.
- Çizgi konumlarını üreten hesap saf fonksiyon + test (ofset, negatif
  öteleme, ölçek 0.5 ve 3).
- Boş ekranda (G10h) ızgara yine yok.

### G10k — Oda satırında ⋮ menü: Düzenle · Sil (sahibi kararı 2026-09-14)

**§7m G10c ve G10d'nin oda silme kararlarını ezer.** Sahibi fark etti:
tasarımda üst barın sağında "Siparişi Tamamla" var (satır 51); oda silme
oraya ait değil. Uzun basma keşfedilemez. Sahibi kararı: *"3 nokta olsun,
tıklayınca menü açılsın, düzenle ve sil olsun."*

- **Satır ikonu:** kalem (`edit`) yerine `MaterialIcons` `more-vert`, **her
  satırda** (kalem de her satırdaydı). İkon rengi ve boyutu kalemle aynı.
  Dokunma hedefi ≥44dp.
- **Menü:** ⋮'nin altında, satırın sağ kenarına hizalı açılan küçük uygulama
  içi menü. Sistem `Alert` **kullanılmaz**: `Alert` ekran ortasında onay
  penceresi gibi durur, menü gibi değil. Konum `measureInWindow` ile ölçülür
  (§7f tuş takımıyla aynı yöntem). Ekran altına taşarsa üstte açılır. Dışına
  dokununca ya da donanım geri tuşunda kapanır. Açıkken arka plan
  karartılmaz, dokunmayı yutan saydam bir arka perde yeterli.
- **İki satır**, her biri ≥48 yükseklik, ikon + metin:
  1. `edit` · **"Adı Değiştir"** → odayı seçer ve satırı mevcut satır içi ad
     düzenlemesine alır (G10d davranışı aynen; metin seçili gelmez).
  2. `delete` · **"Odayı Sil"** (tehlike tonu, G10c'nin `danger` token'ları) →
     mevcut iki adımlı onay aynen (metin: oda + içindeki ölçüler gider,
     geri alınamaz).
- **Görsel dil (tasarımda menü yok, sapma):** zemin beyaz, köşe 12, `1px
  line-strong` kenar, `PanelHandle` ile aynı hafif gölge, iç boşluk 6,
  satır metni 16/600. Genişlik içeriğe göre, en az 200. Değerler adlı sabit.
- **Üst bardan "Odayı Sil" kalkar.** Sağ blokta yalnız "N ölçü eksik" hapı
  kalır. Yer ileride "Siparişi Tamamla" için boş bırakılır; yer tutucu
  **konmaz**.
- Uzun basma **eklenmez** (sahibi istemedi).
- Oda seçimi: satıra dokunmak odayı seçer (değişmez). ⋮'ye dokunmak odayı
  **seçmez**, yalnız menüyü açar. "Adı Değiştir" seçilince seçer.
- Menü açıkken satır içi düzenleme ya da tuş takımı açıksa önce onlar kapanır
  (commit edilir); iki geçici katman üst üste binmez.
- Saf mantık varsa (menü konumu: yukarı/aşağı açılma kararı) fonksiyona
  çıkar, testlenir.

### G10l — PM cihaz doğrulamasında çıkan iki kusur (2026-09-15, `df2811d` sonrası)

G10k `Perde_Tablet` emülatöründe tarandı (13 odalı liste). **Doğru çalışanlar,
tekrar açılmasın diye:** ⋮ her satırda; menü satırın altında, ekran altına
taşarsa yukarıda açılıyor; dışarı dokunma kapatıyor; ⋮ odayı seçmiyor (Oda 1
seçiliyken Oda 2'nin ⋮'si menüyü açtı, seçim değişmedi); "Adı Değiştir" odayı
seçip satırı düzenlemeye alıyor, metin seçili gelmiyor; "Odayı Sil" onayı odayı
adıyla anıyor ve ölçülerin gideceğini söylüyor; üst barda "Odayı Sil" kalkmış,
sağda yalnız hap yeri var; menü açılırken açık düzenleme kapanıyor.

**Kusur olarak yazılmayan gözlem:** seçili bir satırın adına dokunmak
düzenlemeyi açmıyor; G10k'den sonra yeniden adlandırmanın tek yolu ⋮ menüsü.
Bu bilinçli olabilir (G10d oda başlık şeridini kaldırdı), o yüzden madde
açılmadı. Sahibi "satıra çift dokunuş da açsın" derse ayrı madde olur.

**1. "Adı Değiştir" düzenleme kipini açıyor ama klavye gelmiyor.**

Gözlem: ⋮ → "Adı Değiştir" → satırda imleç var ve alan gerçekten odakta
(`adb input text` ile gönderilen karakter alana düştü), ama yumuşak klavye
açılmıyor. Aynı oturumda "Oda Ekle" yolunda klavye açılıyor — yani mekanizma
çalışıyor, bu yolda çağrılmıyor. Sahada sonucu: usta yazmak için ikinci bir
dokunuş arar, o dokunuş da 2. kusura düşer.

- Düzeltme G10i-2'nin açtığı yolun **aynısını** kullanır; ikinci bir
  "klavyeyi aç" kopyası yazılmaz. İki giriş noktası (yeni oda · adı değiştir)
  tek fonksiyonu çağırsın.

**2. Düzenleme açıkken başka satıra ya da tuvale dokunmak düzenlemeyi
kapatmıyor; yazılan metin yanlış odaya gidiyor.**

Gözlem: Oda 2 "Adı Değiştir" ile düzenlemeye alındı → **Oda 5 satırına
dokunuldu** → üst bar ve seçim Oda 5'e geçti, ama odak Oda 2'de kaldı →
yazılan `Z` Oda 2'nin adına gitti (`Oda 2Z`). Tuvale dokunmak da kapatmıyor.
Menü açmak kapatıyor — yani kapanış yalnız o yola bağlanmış.

- **Kural:** satır içi ad düzenlemesi odak kaybında commit edilir. Kapatan
  olaylar: başka satıra dokunma, başka odayı seçme, tuvale dokunma, menü
  açma, tuş takımı açma, klavyenin kapanması. **Tek çıkış noktası** olsun;
  her çağıran yer kendi kopyasını yazmasın (G10a'daki "klavye kapanınca blur
  + commit" yolu yeniden kullanılır — bu kusur o kararın eksik kalan yarısı).
- Boş ada düşerse §7b aynen: `Oda N` geri gelir, boş adlı oda oluşmaz.
- Test: "düzenleme açıkken `selectRoom` çağrılırsa `editingRoomId` null olur
  ve ad commit edilir" store seviyesinde testlenir. Kapatan olayların listesi
  saf bir karara çıkabiliyorsa çıkar.

**G10l'de OLMAYACAK:** satıra çift dokunuşla düzenleme, uzun basma, adın
benzersizliği denetimi, düzenleme sırasında ⋮'nin görünürlüğünü değiştirme.

#### G10m — G10l'in cihaz doğrulamasında çıkan iki şey (2026-09-15, `7dc8eb1` sonrası)

G10l cihazda doğrulandı. **Düzelen:** "Adı Değiştir" artık klavyeyi açıyor
(dev'in teşhisi — menünün `Modal`'ı kapanırken pencere odağı henüz ana ekrana
geçmediği için `showSoftInput` sessizce düşüyordu; bir çerçeve ertelemek çözdü —
cihazda doğrulandı, hipotez kalmadı). Düzenleme açıkken başka satıra dokunmak
artık adı commit ediyor, yazılan metin **yanlış odaya gitmiyor** (`Oda 1A`
commit edildi, sonraki tuş hiçbir yere yazmadı). İki yeni şey:

**1. Klavye açıkken başka satıra dokunuş yutuluyor: commit ediyor ama odayı
SEÇMİYOR.** Gözlem: Oda 1 düzenlenirken Oda 2 satırına dokunuldu → ad commit
edildi, düzenleme kapandı, **ama seçim Oda 1'de kaldı**; Oda 2'ye geçmek için
ikinci dokunuş gerekti. G10l öncesinde o dokunuş odayı seçiyordu — çünkü o
zaman klavye hiç açılmıyordu. Yani bu, G10l-1 ile G10l-2'nin **birlikte**
ortaya çıkardığı bir gerileme, ikisinin de tek başına hatası değil.
- **Hipotez (PM'den, dev doğrulasın):** oda listesini taşıyan kaydırma
  görünümünde `keyboardShouldPersistTaps` varsayılanı (`"never"`) klavye
  açıkken ilk dokunuşu yutuyor. `"handled"` beklenen davranışı verir. Dev
  önce ölçsün, körlemesine değiştirmesin.
- **Kabul:** klavye açıkken başka satıra **tek dokunuş** hem commit etsin hem
  o odayı seçsin. Sahada iki dokunuş, "dokundum bir şey olmadı" demektir.

**2. Düzenleme bitince yumuşak klavye kapanmıyor.** Commit'ten sonra odakta
alan yok ama klavye ekranın alt ~%40'ını kaplamaya devam ediyor; tuvale
dokunmak da kapatmıyor. Zoom düğmelerini ve tuvalin alt yarısını örtüyor.
- G10a "klavye kapanınca blur + commit" diyordu; tersi yazılmamıştı, bu yüzden
  gerileme değil **eksik yarım**: commit olduğunda klavye de kapanır.
- Tek çıkış noktasına bağlansın (G10l-2'nin `commitEditingRoomName` yolu),
  her çağıran yer kendi `Keyboard.dismiss()` kopyasını yazmasın.
- Sınır durumu: tuş takımı (ölçü girişi) uygulama içi, sistem klavyesi değil —
  onun davranışı değişmez.

**G10m'de OLMAYACAK:** boş tuval alanına dokununca düzenlemenin kapanması
(dev G10l'de bilerek kapsam dışı bıraktı: `useCanvasViewport`'un
`onStartShouldSetPanResponder` ayrımına dokunmak G10f/G10g'nin sürükleme
ayrımını bozma riski taşıyor; cihazda görülen kusur satır↔satır senaryosuydu).
Gerekirse sahibi ayrı madde açar.

### G10'da OLMAYACAK

Pencereyi ölçekleme ya da döndürme. Çoklu seçim. Pencereyi odalar arasında
taşıma. Uzun basma menüleri. Panel genişliğini sürükleyerek ayarlama. Dosya
adının kalıcılığı. Üst barda Faz 1 öğeleri (§7c).

## 7n. Plan değişikliği — süre testi kapısı ertelendi (sahibi kararı 2026-09-14)

Sahibi: *"Ölçü ekranını diğer ekranları da bitirdikten sonra test ettirmeyi
düşünüyorum. Perdeci müşterisini girsin, siparişini oluştursun, ölçüsünü
alsın, tam akışta test etsin. Plandan sapıyorum ama bunu kabul et."*

**Ne değişti:**
- Faz 0 sonrası "kod durur, ustayla kronometreli süre testi" kapısı
  (§1, CLAUDE.md, isterler §2 kabul kriterleri) **şimdi yapılmıyor**.
- Sıradaki iş G10 bitince **sipariş akışı ekranları** (müşteri → sipariş →
  ölçü). Kapsamı ve contract'ı ayrı yazılacak; bu contract'a eklenmez.
- Test **tam akışta** yapılacak. `TASK.md`'deki protokol (iş başına iki tur,
  araya girmeme, not edilecekler, karar kuralı) çöpe gitmiyor, o test için
  uyarlanır.

**Neyi kaybediyoruz (kayıt için, itiraz değil):** kapının amacı, ölçü ekranı
kağıttan yavaşsa üstüne ekran kurmadan öğrenmekti. Erteleme bu riski tam
akış testine taşıyor. Orada ölçü ekranı yavaş çıkarsa, düzeltme turu artık
üstüne kurulmuş ekranlarla birlikte yapılır. Protokolün "hangi adım
yavaşlattı" notu bu yüzden tam akışta **ekran ekran** tutulmalı. Yoksa
yavaşlığın ölçüde mi, müşteri/sipariş girişinde mi olduğu ayrışmaz.

## 8. Açık sorular — dev karar VERMEZ, PM'e yönlendirir

- [x] ~~**Yükseklik nokta sayısı.**~~ G5b araştırmasıyla kapandı: nokta parçaya
      bağlı, parça başına bir tane (F0-4 + isterler §5 `parca_ref`). Tasarımın
      "üç parça iki yükseklik" hali eksik ölçüdür, ayrı bir model değil.
      Gerekçe §7h'de.
- [ ] **`tul` ve `toplama` çizimde nasıl görünmeli?** F0-8 stor/fon/korniş'i
      adıyla veriyor, plise tasarımda var; bu ikisi hiçbir kaynakta yok. Faz 0'da
      etiketli sade bant olarak çiziliyor, doku **uydurulmadı**. Süre testinde
      ustaya sorulacak.
- [ ] **Kısmi toplam gösterimi.** `toplamGenislik` şu an bir parça boşsa `null` döndürüyor
      (ekranda `?`), çünkü `96 + ? + 93` için `276` basmak yanlış genişlik gösterir.
      Alternatif `276+?` gibi bir gösterim. **Süre testinde ustanın tepkisiyle kapanacak.**
      Dev bu davranışı değiştirmez.
- [x] ~~Zoom kontrolleri tasarımda dekoratif. Faz 0'da **yapılmayacak**; gerekirse PM açar.~~
      **Sahibi 2026-09-11'de açtı** ve iki parmakla zoom + tek parmakla kaydırmayı da
      istedi. Yapıldı, bkz. §7k.
- [ ] **Şablon adları çizime karşılık gelmiyor.** Sahibi 2026-09-15: *"L pencere
      diyor, balkon kapılıda olduğu gibi iki parçalı pencere ekliyor ama ortada L
      şekli yok."* Doğru: şablon bugün **yalnız "kaç parçayla doğsun"** demek
      (§7d, `createSegmentsForTemplate`). Ama seçici kartı (`TemplatePreview`)
      köşe için **L**, kademeli için **basamak** çiziyor — kullanıcı kartta bir
      şekil görüp dokunuyor, tuvalde düz dikdörtgen buluyor. Ayrıca
      `balconyDoor` ile `stepped` sonuçta aynı (ikisi de 2 parça). Kademeli
      veriden kendiliğinden doğabilir (yükseklikler farklı girilince), köşe/L
      ise veri modelinde **hiç yok** (açı/dönüş kavramı yok).
      Seçenekler: (a) kartlar da "N parça" anlatsın, isimler vaat etmesin;
      (b) geometri veri modeline girsin (Faz 0 dışı, isterler'de yok);
      (c) şablon listesi sadeleşsin. **Karar sahibinin + ustaya sorulacak**
      (isterler §7.5: tasarım aracı iki kez sektör kuralı uydurdu). Dev bu
      davranışı kendiliğinden değiştirmez.
- [ ] **Serbest mod = kroki (sahibi kararı 2026-09-15, Faz 0 DIŞI).** Sahibi:
      *"serbest modta parçasız pencere geliyor, biz sıfırdan parça ekliyoruz;
      bence serbest mod elle çizim olmalı, sağdaki panel kalkar yerine ince bir
      araç çubuğu gelir, ölçü hesabını perdeci manuel yapar."* Konuşuldu,
      yön karara bağlandı; **ne zaman yapılacağı ayrı contract'ın işi, Faz 0'da
      hiçbir şey yapılmaz.** Karara bağlananlar:

      - **Çizim bir "pencere" değil, odaya iliştirilen "kroki"dir.** Gerekçe:
        parametrik pencereden veri çıkar (parça genişlikleri, yükseklikler,
        ürün katmanı, konum, toplam, "N ölçü eksik"); elle çizimden resim
        çıkar. Kroki pencere sayılırsa ölçüleri `null` kalır, sayaç "1 ölçü
        eksik" demeye devam eder, usta "ölçüyü çizimin üstüne yazdım" der.
        Kroki ayrı durunca sayaç, toplamlar ve ürün katmanları kirlenmez;
        veri modeli ikinci bir gerçeğe bölünmez.
      - **Hedef cihazda aktif kalem varsayılır** (sahibi: kalemli tablet temin
        edilecek; kalemi olmayan perdeci serbest modu değil normal akışı
        kullanır). Parmakla kroki kağıttan yavaş olur — özellik bu varsayım
        düşerse yeniden değerlendirilir.
      - **Araç çubuğu asgari:** kalem · silgi · geri al. Fırça ve renk
        kataloğu **yok** (usta kağıtta tek kalemle çiziyor; renk kataloğu
        çıktı ekranlarındaki kumaş kataloğuyla karışır). En fazla iki renk
        anlamlı olabilir: siyah çizim, kırmızı not. Gerekirse sonra eklenir.
      - **Sıra:** sipariş akışı ekranları → Faz 1 kalıcılık → kroki. Faz 0'da
        kalıcılık olmadığı için çizilen kroki uygulama kapanınca gider, test
        bile edilemez. Maliyet çizimde değil (Skia zaten var): stroke
        verisinin saklanması, PDF'e gömülmesi, senkron boyutu.
      - **Açık kalan:** ustanın elle yazdığı ölçü nereye gider? İmalat
        föyünde "elle girilmiş ölçü" alanı mı (veri, fiyat/miktarla
        konuşabilir), yoksa yalnız krokinin üstündeki yazı mı (resim)?
        Elle giriş meşru (CLAUDE.md §4: bilinmeyen kural varsa elle giriş
        bırak, kural uydurma); alanın **nerede durduğu** karara bağlanmadı.
      - Bu karar yukarıdaki **şablon adları** sorusuyla bağlantılı: kroki
        gelince `blank` şablonunun anlamı değişir ("parçasız pencere"den
        "kroki"ye), yani o soru kapanırken bu da hesaba katılır.
