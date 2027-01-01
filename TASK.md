# TASK — Faz 0 canlı ilerleme

> **FAZ 0 KODU BİTTİ — 2026-09-11.** F0-1 … F0-11 tamam + sahibinin açtığı G8
> (tuval kabuğu, zoom, geri al/ileri al). 155 test geçiyor, depo temiz, `main`
> push edildi, hepsi cihazda doğrulandı.
>
> **2026-09-14:** G9 + G9b görsel düzeltmeleri (sahibinin işaret ettiği üst şerit,
> pencere hattı, seçim çerçevesi) kapandı, PM cihazda doğruladı. 159 test.
>
> **PLAN DEĞİŞTİ — 2026-09-14 (sahibi kararı, contract §7n).** Süre testi kapısı
> ertelendi. G10 bitince sıradaki iş **sipariş akışı ekranları** (müşteri →
> sipariş → ölçü); test ustayla **tam akışta** yapılacak. Aşağıdaki protokol o
> test için uyarlanacak, "hangi adım yavaşlattı" notu ekran ekran tutulur.
>
> Kararlar + gerekçeler contract §7b…§7n'de, açık sorular contract §8'de.

> Contract: `contracts/FAZ0_CONTRACT.md`. **Yeni madde ekleme PM'in işidir**; dev kutu işaretler, madde açmaz.

## Bitti

- [x] **Iskelet** — Expo SDK 54 + TS + Skia + NativeWind, yatay Android tablet hedefi. Cihazda doğrulandı. (`e511a80`)
- [x] **Veri tipleri** — isterler §5'in tuvale düşen parçası, `Olcu = number | null`. (`0aca2d1`)
- [x] **`parseNum` + toplam + satır içi toplama** — 19 test geçiyor. (`0aca2d1`)

## Sırada

### G1 — Yerleşim + depo + oda listesi (F0-1)

- [x] `src/theme/layout.ts` — yerleşim oranları ve dokunma hedefi sabitleri (contract §3)
- [x] `src/lib/id.ts` — `yeniId()`, `expo-crypto` `randomUUID()`
- [x] Barlow fontları yüklenir; yüklenmeden ekran render edilmez
- [x] `src/components/ui/AppText.tsx` — tipografi token'ı tek yerden
- [x] `src/store/olcuStore.ts` — Zustand: `odalar`, `seciliOdaId`, `odaEkle`, `odaSil`, `odaSec`
- [x] Üç parçalı esnek yerleşim (sol liste · orta tuval yeri · sağ panel yeri)
- [x] `OdaListesi` — kaydırılabilir (10 odalı ev senaryosu), başlıkta "Odalar · N"
- [x] ~~Oda ekleme: serbest metin girişi~~ → **G1b ile değişti**, contract §7b

### G1b — Oda ekleme yeniden tasarımı (F0-1, sahibi kararı 2026-09-10)

- [x] "Oda Ekle" hiçbir şey sormaz, odayı anında `Oda N` adıyla oluşturur ve seçer
- [x] `Oda N` numarası oda sayısından değil, mevcut `^Oda (\d+)$` adlarının en büyüğünden türetilir
- [x] Ekleme anında metin girişi / çip / modal **yok**
- [x] Seçili odanın adı orta tuval alanının üstünde, dokununca düzenlenebilir
- [x] Ekleme sonrası isim alanı otomatik odaklanır, klavye açılır
- [x] Ad boş bırakılırsa `Oda N` geri gelir; boş adlı oda oluşmaz
- [x] Oda silme, oda seçme (seçili satır görsel olarak belli)

### G1c — Kalem ikonu + güvenli silme (F0-1, sahibi kararı 2026-09-10)

- [x] Satırdaki `Sil` yazısı kalem ikonuyla değişir, dokunma hedefi en az 44dp
- [x] Kalem → üç seçenekli `Alert`: Adı Değiştir · Odayı Sil · Vazgeç
- [x] "Adı Değiştir" odayı seçer ve tuval başlığını düzenleme moduna alır (mevcut mekanizma)
- [x] "Odayı Sil" ikinci onay sorar; metin oda **ve içindeki ölçülerin** gideceğini söyler
- [x] Başlığa doğrudan dokunma hızlı yol olarak kalır

### G2 — Şablon seçici → pencere ekleme (F0-2)

- [x] `src/domain/sablon.ts` — 5 şablon tanımı, şablon başına parça sayısı/oranları
- [x] Şablon seçici; "Pencere Ekle" akışı
- [x] Pencere parçaları `genislik: null` doğar

### G3 — Ölçekli render + `?` + dokunma katmanı (F0-5, F0-6, F0-10)

- [x] Skia geometri: pencere ve parçalar gerçek orana göre
- [x] Üstte mutlak konumlu `Pressable` katmanı, her hedef en az 44dp
- [x] Boş ölçü `?` olarak, kehribar tonda

### G4 — Tuş takımı (F0-7)

- [x] 4x4 pad: `1 2 3 Sil / 4 5 6 ⌫ / 7 8 9 + / , 0 00 Tamam`, tuş 74
- [x] Satır içi toplama, cm/mt geçişi
- [x] "Sil" alanı boşaltır (`null`), sıfırlamaz
- [x] Pad konumu düzenlenen alanın ölçülen konumundan kaçırılır

### G5 — Genişlik parçaları + yükseklik (F0-3, F0-4)

- [x] Sağ panelde parça ekle / sil / sırala (panel sayı kutusu tutmaz)
- [x] Toplam otomatik, parantez içinde, kağıttaki konumda
- [x] Yükseklik parça başına ayrı — tuvalde sağ sütun + sağ panelde salt okunur liste
- [x] Parça silinince yüksekliği de düşer, yetim nokta kalmaz (testli + cihazda doğrulandı)
- [x] Çizim anatomisi (contract §7e): hat 2px, tam boy ayırıcılar kalktı, üst kenar
      parça başına ⊓, dolu değer için sayı kutusu stili

### G6 — Ürün katmanı + konum (F0-8, F0-9)

- [x] 6 ürün tipi, dokunma hedefi 80 — altıncısı "Toplama" (tasarımın "Aksesuar"ı değil, isterler F0-8)
- [x] Katmanın çizime görsel karşılığı (stor = ortada kutu, fon = taralı dikey panel, korniş = üst çizgi + ayak)
- [x] Konum şeması gerçek parça sayısından üretilir + "Tam genişlik"; jenerik "sol kanat" yok
- [x] Parçası silinen katmanın konumu `null` olur — katman silinmez, konumu uydurulmaz, tuvale çizilmez

### G7 — Eksik ölçü özeti + işaretler (F0-11)

- [x] "N ölçü eksik" özeti, hatırlatma tonunda (kehribar, üst şeritte, oda kapsamında)
- [x] Konumsuz perde ayrı sayılır, "N ölçü eksik"in içine karıştırılmaz
- [x] 4 işaret: kavis · çentik · kalorifer payı · eşik — aç/kapa çipler
- [x] Dördünün de çizime karşılığı düşüyor (hepsi tasarımda çiziliydi, uydurma yok)

### G8 — Tuval kabuğu, zoom, geri alma (sahibi kararı 2026-09-11, contract §7k)

- [x] Tuval zemininde kılavuz ızgarası (ince 20 · kalın 100, tasarımdan)
- [x] "Pencere Ekle" kendi başlık şeridinde; şeridin altında kenar, sağında geri/ileri + "Ölçüler cm"
- [x] Zoom düğmeleri: `+` · `−` · `SIĞDIR`
- [x] İki parmakla zoom, tek parmakla kaydırma (odak noktası korunur, 8dp eşiği)
- [x] Geri al / ileri al — anlık görüntü yığını, no-op eylemler geçmişe yazılmaz
- [x] Ürün etiketi ile kavis etiketinin çakışması düzeltildi

### G9 — Görsel düzeltmeler (sahibi işaret etti 2026-09-11, contract §7l)

- [x] Üst şerit yüksekliği 68 (hap şeride sıkışmıyor)
- [x] Pencere hattı tek `Path`: köşeler birleşik, dış ⊓ parçalar gövde kenarıyla hizalı
- [x] Seçim çerçevesi tasarımdaki payla (kutu genişliğine oranlı, asimetrik)

#### G9b — PM cihaz doğrulamasında çıkan iki kusur (contract §7l "G9b")

- [x] "N ölçü eksik" hapı şeritte dikeyde ortalı (`self-start` kaldırıldı)
- [x] ⊓ parçalar arasında görünür 2px boşluk (dış yüzler arası), saf fonksiyon + testi

### G10 — Tuval davranışı, silme, paneller, üst bar (sahibi kararı 2026-09-14, contract §7m)

Alt görevler sırayla, her biri ayrı commit.

- [x] **G10a** Pencere kutusu genişliği ekran genişliğinden (orta sütundan değil)
- [x] **G10a** Satır içi ad alanları klavye kapanınca blur + commit
- [x] **G10b** Geri al / ileri al oda başına; oda ekle/sil/adlandır geçmişe girmez (testli)
- [x] **G10c** Sağ panel başlığında "Pencereyi Sil" (onaylı, geri alınabilir, `removeWindow` testli)
- [x] **G10c** Kalem yalnız ad düzenler; üç seçenekli Alert kalkar
- [x] **G10d** Üst bar 68: temsili salt okunur başlık ("Kazım Yıldırım" + "Ölçü alınıyor · oda"), sağda hap + "Odayı Sil" (iki adımlı onay)
- [x] **G10d** Oda başlık şeridi kalkar; oda adı listedeki satırda düzenlenir, "Oda Ekle" sonrası yeni satır odaklı
- [x] **G10e** Sol ve sağ panel tutamakla açılır/kapanır; kapalı tutamak tamamen ekranda, ≥44dp
- [x] **G10f** Jest yakalayıcı tüm tuval görüntü alanında (içerik kapsayıcısında değil); boşluktan sürükleme tuvali kaydırır
- [x] **G10f** Seçili pencere sürüklenir, diğerleri ve boş alan tuvali kaydırır
- [x] **G10f** `Window.canvasPosition` (kutu genişliği biriminde), mutlak yerleşim, `nextWindowPosition` testli
- [x] **G10f** Taşıma geçmişe tek adım, zoom altında doğru, SIĞDIR gerçek konumlardan

#### G10g — PM cihaz doğrulamasında çıkan dört kusur (contract §7m "G10g")

- [x] Seçili pencere gerçekten sürükleniyor (dokunma noktası görüntü alanı koordinatında, dönüşüm testli)
- [x] Panel tutamakları açık/kapalı iki durumda da tuval başlığındaki öğelerin üstüne binmiyor
- [x] Yeni eklenen pencere görüntü alanında değilse görüntü kaydırılıyor (zoom değişmez, testli)
- [x] Müşteri adı 22 çiziliyor; `AppText` boyut çakışması kök nedeninden çözüldü

#### G10h — Oda yokken boş ekran (sahibi kararı 2026-09-14, contract §7m "G10h")

- [x] Oda sayısı 0: yalnız üst bar + ortada "Henüz oda eklenmedi." ve "Oda Ekle"; paneller, tutamaklar, tuval başlığı, zoom, hap, ızgara yok
- [x] "Oda Ekle" → tam düzen, iki panel açık, yeni satır odaklı ve seçili
- [x] Son oda silinince boş ekrana dönülür, panel durumu sıfırlanır

#### G10i — İki gerileme (contract §7m "G10i")

- [x] Ölçü silinince boş kutunun kenarlığı doğru (dört kenar + gölge iki durumda da açık, `undefined` yok)
- [x] Boş ekrandan ve sol panelden "Oda Ekle" sonrası klavye açılıyor, metin seçili

#### G10j — Tuş takımında "Sil" + ızgara tuvalle hareket (sahibi 2026-09-14, contract §7m "G10j")

- [x] "Sil" sonrası tuş takımı boş durumu gösteriyor (kehribar `?` + boş ipucu), gösterge kararı saf fonksiyon + test
- [x] Kılavuz ızgarası kaydırmayla kayıyor, zoom'la ölçekleniyor (çizgi kalınlığı sabit), konum hesabı testli, takılma yok

#### G10k — Oda satırında ⋮ menü (sahibi kararı 2026-09-14, contract §7m "G10k")

- [x] Kalem yerine `more-vert`, her satırda; ⋮ odayı seçmez, menüyü açar
- [x] Uygulama içi menü (Alert değil): "Adı Değiştir" · "Odayı Sil"; ölçülen konumda, altta yer yoksa yukarı; dışarı dokunma ve geri tuşu kapatır; konum kararı testli
- [x] Üst bardan "Odayı Sil" kalktı, sağda yalnız hap; silme onayı tek yerde

#### G10l — PM cihaz doğrulamasında çıkan iki kusur (contract §7m "G10l")

- [x] "Adı Değiştir" sonrası klavye açılıyor (G10i-2'nin yolu yeniden kullanılır, kopya yazılmaz)
- [x] Satır içi ad düzenlemesi odak kaybında commit ediliyor: başka satır, başka oda, tuval, menü, tuş takımı, klavye kapanması — tek çıkış noktası
- [x] `selectRoom` düzenleme açıkken çağrılınca `editingRoomId` null + ad commit (testli)

#### G10m — G10l'in cihaz doğrulamasında çıkan iki şey (contract §7m "G10m")

- [x] Klavye açıkken başka satıra **tek dokunuş** hem commit ediyor hem o odayı seçiyor
- [x] Düzenleme commit edilince yumuşak klavye kapanıyor (tek çıkış noktasında)

## Faz 0 kapısı — süre testi protokolü

> Kaynak: isterler §2 "Faz 0 kabul kriterleri". Bu, o kriterlerin sahada
> uygulanabilir hâli. **Kod bu kapıdan önce durur.**

- [ ] **Hazırlık**
  - [ ] Ustanın **kendi 3 gerçek kağıdı** yanında olsun (yeni iş değil, bilinen iş —
        ölçüyü düşünme süresi ölçüme karışmasın).
  - [ ] Tablet şarjlı, uygulama kurulu, **Metro'suz çalıştığı** doğrulanmış.
  - [ ] Kronometre ayrı bir cihazda (tablette değil — uygulamadan çıkmak süreyi bozar).
  - [ ] Uygulama her iş öncesi **sıfırdan açılır** (Faz 0'da kalıcılık yok, veri zaten gider).

- [ ] **Ölçüm — her iş için iki tur**
  - [ ] **Tur 1, kağıt:** usta işi her zamanki gibi kağıda yapar. Süre yazılır.
  - [ ] **Tur 2, tablet:** aynı işi tablette yapar. Süre yazılır.
  - [ ] Sıra her işte değiştirilir (1. iş kağıt→tablet, 2. iş tablet→kağıt, 3. iş kağıt→tablet)
        — ikinci turda işi zaten hatırlamanın getirdiği hızlanma tek tarafa yığılmasın.
  - [ ] **Araya girilmez.** Usta takılırsa nerede takıldığı yazılır, yol gösterilmez;
        gösterilen her yol ölçümü geçersiz kılar.

- [ ] **Her iş için not edilecekler**
  - [ ] Kağıt süresi · tablet süresi
  - [ ] Ustanın **duraksadığı** her an: hangi ekran, hangi adım, kaç saniye
  - [ ] Yanlış dokunuşlar ve geri alma denemeleri
  - [ ] Ustanın kendi cümleleri (özellikle şikâyet ve "bu ne işe yarıyor")

- [ ] **Ustaya sorulacak açık sorular** (contract §8'in saha tarafı)
  - [ ] **Tül ve toplama kağıtta nasıl görünüyor?** Kod ikisini etiketli sade bant
        çiziyor; stor/fon/korniş/plise'nin karşılığı belliydi, bu ikisi hiçbir kaynakta yok.
  - [ ] **Bir parça boşken toplam ne görünmeli?** Şu an `?`. Alternatif `276+?`.
  - [ ] Yükseklik sütunu sağda mı olmalı, yoksa parçanın altında mı?
  - [ ] Parça sıralama ↑/↓ ile yapılıyor (sürükleme değil) — yeterli mi, kullanıldı mı?

- [ ] **Karar**
  - [ ] Tablet kağıttan **yavaşsa Faz 1'e geçilmez.** Hangi adımın yavaşlattığı yazılır,
        **en fazla bir düzeltme turu** yapılır, tekrar ölçülür.
  - [ ] İkinci turda da yavaşsa sorun tek bir ekranda değil; kurgu sahibiyle
        yeniden konuşulur.

---

# TASK — Sipariş Akışı (Faz 1 ekran iskeleti)

> Contract: `contracts/SIPARIS_AKISI_CONTRACT.md`. **Yeni madde ekleme PM'in işidir**;
> dev kutu işaretler, madde açmaz. Sahibi kararları contract §2'de.

## Tur 0 — Navigasyon iskeleti (contract §5)

- [x] `expo-router` (+ `react-native-screens`, `react-native-safe-area-context`) kurulur, `main` alanı `expo-router/entry` olur
- [x] Font yükleme kök layout'a taşınır; **fontlar yüklenmeden ekran render edilmez** kuralı korunur (FAZ0 §4)
- [x] Ölçü ekranı bir route olarak açılır, **davranışı değişmez**, 234 test geçmeye devam eder
- [x] Yeni development build cihaza kurulur (Gradle); PM tarar, ölçü ekranı G10'daki gibi çalışır
- [x] Donanım geri tuşu ve ekran geçişi çalışır
- [x] **Tur 0'da başka hiçbir şey yapılmaz** — yeni ekran yazılmaz

## Tur 1a — Müşteri listesi + Yeni Müşteri (contract §3, §6, §7a)

- [x] `Customer` tipi (§6): uuid, ad zorunlu, telefon/adres `null` olabilir, `createdAt`
- [x] Müşteri store'u; `addCustomer` boş adı reddeder (testli)
- [x] Sol menü (rail): oran tabanlı genişlik, tek öğe "Müşteriler", temsili firma/kullanıcı blokları
- [x] Üst şerit: "Müşteriler" başlığı + "+ Yeni Müşteri"; çevrimdışı rozeti **çizilmez**
- [x] Arama kutusu + "Tümü" / "Bu ay" çipleri ("Eksik ölçü" çipi **çizilmez**)
- [x] Arama ad + telefonda; büyük/küçük harf ve Türkçe karakter duyarsız (saf fonksiyon + test)
- [x] Kart ızgarası: baş harf kutusu, ad, telefon, son sipariş "—", "0 sipariş" rozeti; dar ekranda tek sütun
- [x] Boş durum: "Henüz müşteri eklenmedi." + kesikli "+ Yeni Müşteri" (G10h kalıbı)
- [x] "Yeni Müşteri" kutusu (şablon seçici görsel dili, `Alert` değil): Ad · Telefon · Adres
- [x] Ad boşken "Kaydet" pasif; boş adlı müşteri oluşmaz; telefon `phone-pad`, maskeleme yok
- [x] Kaydedince kutu kapanır, müşteri listede görünür (detaya gitme Tur 1b'de)

#### Tur 1a-d — PM cihaz doğrulamasında çıkanlar (contract §7a-4)

- [x] Sol menüdeki hayalet "—" / "0 sipariş" metni — **yeniden üretilemedi, kapatıldı.** Dev (uiautomator dump) ve PM (temiz soğuk açılış + dump, 2026-09-15) sol menü bölgesinde (x<397) yalnız "Ölçüm", "Yıldırım Perde", "Müşteriler", "Yasin Usta", "Saha ekibi" düğümlerini buldu. Kod değişikliği yapılmadı; ilk gözlem büyük ihtimalle ekran görüntüsünün yanlış okunması ya da canlı yenileme ara sürümüydü.
- [x] Tek müşteri varken kart satırı doldurmuyor, bir sütun genişliğinde kalıyor
- [x] Klavye açıkken kutu ve "Kaydet" erişilebilir (yeni paket eklenmeden)
- [x] Kutu açılınca "Ad" alanı odaklanıyor ve klavye geliyor (G10l-1'in Modal yarışına dikkat)
- [x] Rail metinleri tasarımdan: "Yıldırım Perde" · "Yasin Usta" · "Saha ekibi"
- [x] Rail'deki bütün metin ve çizgiler beyaz tonunda (koyu çizilenlerin kök nedeni ölçülür; `AppText` renk çakışmasıysa kökten çözülür) — contract §7a-4 madde 6

**Madde 6 notu (dev, cihazda ölçüldü):** Kök neden `AppText`/`mergeTextClassName`
DEĞİL — düz `text-white` (opaklıksız) aynı birleştirme yolundan geçip doğru
basıyordu, yalnız `text-white/62` ve `border-white/16` (opaklık ekli) koyu
basıyordu. Karşı kanıt: `NewCustomerBox`teki `bg-primary/40` (Kaydet pasif
hâli) cihazda doğru soluk basıyor — yani NativeWind'in opaklık değiştiricisi
genel olarak bozuk değil, özellikle `text-`/`border-` renklerinde
uygulanmıyor. Üç kullanım yeri (`CustomerRail.tsx`: firma adı, rol, ayırıcı
çizgi) inline `style`e (`rgba(255,255,255,N)`) taşındı — `RoomMenu`/
`MissingSummary`nin "RN inline style className okuyamıyor" gerekçesiyle
aynı desen. Cihazda doğrulandı, ekran görüntüsü kırpılıp incelendi.

**Madde 1 notu (dev, cihazda ölçüldü — PM'e dönüş gerekiyor):** `emulator-5554`de
(1) fabrika ayarına dönmüş, (2) `git stash` sonrası tekrar `git stash pop`
edilmiş temiz `399dd2a..9dee711` build'inde, (3) hem 1 hem 2 müşteriyle,
hem ekran görüntüsü hem `adb shell uiautomator dump` ile hayalet metin
ARANDI — rail bölgesinde ("—"/"0 sipariş" metniyle eşleşen hiçbir düğüm
yok, tüm `—`/`0 sipariş` düğümleri x≥594, rail x<400'de bitiyor) hiçbir iz
bulunamadı. Kod tarafında da `CustomerRail.tsx` bu metinleri hiç
içermiyor. Hipotez: PM'in taramasında görülen, o an Metro'nun Fast
Refresh'le servis ettiği ARA bir kod sürümünün geçici görsel artefaktı
olabilir (canlı düzenleme sırasında sık görülür), kalıcı bir kod hatası
değil. **Kutu işaretlenmedi** — kanıtla doğrulanmış bir düzeltme yapılmadı;
PM temiz bir kurulumda (tam kapatma + yeniden açma) tekrar dener, hâlâ
görürse yeni bir ölçüm (ekran koordinatı + hangi build) ister.

## Tur 1b — Müşteri detay (contract §2/5, §3, §7a, §7a-3, §7b)

- [x] Açılış ekranı müşteri listesi; ölçü ekranı kendi route'unda (Tur 1c'ye kadar yalnız derin bağlantı), geçici "ölçüye git" düğmesi yok
- [x] Rail tepesi: logo yuvası (firma baş harfleri, `initialsFromName` yeniden kullanılır) + "Yıldırım Perde"; "Ölçüm" kalkar
- [x] Müşteri kartına dokunma detayı açar; "Yeni Müşteri" kaydedince doğrudan detaya gider
- [x] Detay üst şeridi: geri düğmesi + müşteri adı; **"+ Yeni Sipariş" çizilmez** (Tur 1c)
- [x] Bilgi kartı: avatar, Telefon + Adres (Müşteri No yok), dar ekranda alt alta
- [x] Ara (`tel:`) / Konum (harita) `Linking` ile; alan `null` ise düğme görünürde pasif; yeni paket yok
- [x] Bilgi kartında `more-vert` → tek satırlı menü "Bilgileri Düzenle" (G10k kalıbı)
- [x] Yeni Müşteri kutusu düzenleme kipi: aynı component, başlık "Müşteriyi Düzenle", alanlar dolu, kaydedince kart güncellenir (store `updateCustomer` testli, boş ad reddi dahil)
- [x] Sipariş bölümü: "Siparişler · 0" başlığı + "Bu müşterinin siparişi yok." (düğme yok)
- [x] Donanım geri tuşu: detaydan listeye döner, listede uygulamadan çıkar

**Dev notu (rail paylaşımı, kutu işaretlenmemiş bir sapma değil, PM'e bilgi):**
Rail artık `CustomersScreen`/`CustomerDetailScreen`in kendi içinde değil,
`app/customers/_layout.tsx`'in `CustomersShell`inde — vault'un Routing &
View Mimarisi kuralı (ZORUNLU: "kalıcı UI layout'ta yaşar") gereği. Bu yüzden
`app/customers.tsx` → `app/customers/index.tsx` taşındı, `app/customers/
_layout.tsx` ve `app/customers/[id].tsx` yeni eklendi. Contract bunu madde
madde istemiyordu ama "rail iki ekranda da aynı" gereksinimini karşılamanın
mimari olarak doğru yolu buydu; cihazda doğrulandı (bkz. dev raporu).

#### Tur 1b-d — PM cihaz doğrulamasında çıkanlar (contract §7b-2)

- [x] **Çökme:** kutuda alanlar arası geçip yazarken `NullPointerException` (Fabric `StateWrapperImpl`) — önce yeniden üretilir, hangi commit'le başladığı bulunur, kök nedenden düzeltilir
- [x] Türkçe büyük harf: "SIPARIŞLER" → "SİPARİŞLER"; büyük harf etiketleri tek yerden, `tr-TR` kuralıyla (testli)
- [x] Ara / Konum düğmeleri bilgi kartının sağında (§7b); dar ekranda alta inebilir — **PM (cihaz): geniş tablette hâlâ alt satırda, solda → Tur 1b-d2**

**Çökme kök nedeni (dev, cihazda ölçüldü):** Kod `50afc98`den (Tur 1a-d-3,
`handleModalShow`/`FOCUS_DELAY_MS`) beri değişmedi — Tur 1b bunu YAZMADI,
yalnız yeniden üretemedi çünkü Tur 1a-d testi tek alan (Ad) dolduruyordu.
`setTimeout(..., 500)` KOŞULSUZDU: kullanıcı 500ms içinde Telefon'a/Adres'e
geçip yazmaya başlasa bile süre dolunca "Ad"a `.focus()` çağırıyordu —
programatik odak, Adres'te aktif bir IME `commitText` işlemi SÜRERKEN odağı
zorla çekiyordu. Cihazda üç kez ayrı ayrı yeniden üretildi (harfler yanlış
alana düşüyor/kayboluyordu, ör. "Merkez" yerine Adres'te yalnız "Me"
kalıyordu) — bu, PM'in `StateWrapperImpl.updateStateImpl`
`NullPointerException`ini tetikleyen mekanizmayla birebir örtüşüyor. Düzeltme:
`.focus()` yalnız kullanıcı o süre içinde KENDİSİ hiçbir alana dokunmadıysa
çağrılıyor (`hasFocusedFieldRef`, Telefon/Adres'in `onFocus`u işaretliyor);
zamanlayıcının kendisi (500ms bekleme gerekçesi hâlâ geçerli) kaldırılmadı.
Beş kez cihazda (gerçek dokunuşa en yakın: aç → 0.6s bekle → art arda üç
alana sıfır gecikmeyle geç ve yaz) tekrar denendi, çökme/karışma bir daha
ÇIKMADI. Literal `NullPointerException`i adb ile birebir yeniden üretemedim
(PM'in gördüğü gerçek parmak dokunuşuyla farklı zamanlama), ama karışma
semptomunun kendisi güvenilir şekilde üretildi ve düzeltildi — mekanizma
aynı, PM tam davranış taramasında doğrulayacak.

#### Tur 1b-d2 — düzeltmeler sonrası PM doğrulaması (contract §7b-3)

- [x] Ara / Konum 1280dp genişlikte bilgi bloğuyla **aynı satırda, sağda**; alt satıra yalnız gerçekten dar ekranda iner (önce ölçülür)

**Kök neden (dev, cihazda `uiautomator` ile ölçüldü — 2560x1600 / 1280dp).**
PM'in tahmini doğrulandı: bilgi bloğunun genişlik kısıtı yoktu. Sütunlar
`flexBasis 160/220` + `flexGrow 1/1.4` ile tanımlıydı ve genişliği BELİRSİZ
bir kapsayıcı içinde `flexGrow` basis'i aşıp satırın tamamını yiyordu —
ölçülen: Telefon sütunu **424.5dp** (basis 160), Adres sütunu **517dp**
(basis 220) ve sağ kenarı **1280dp**, yani ⋮ düğmesinin altından taşıyordu.
Blok satırı doldurunca `flex-wrap` düğme grubunu alt satıra, sola atıyordu
(Ara 238..349, Konum 359.5..470 — tam 232dp, grubun `minWidth`i). Oran da
bozuktu: 517/424.5 = 1.22, oysa contract "1fr · 1.4fr" diyor.
`computeCardWidth`in çözdüğü hatanın (§7a-4 madde 2) aynı ailesi.

**Düzeltme:** üst satır artık SARMIYOR (`flex-wrap` kalktı), bilgi bloğu ve
sütun kapsayıcısı `flex-1` (kesin genişlik), düğme grubu sabit genişlik —
düğmelerin kendiliğinden alta düşme yolu kapalı. Alt satıra inme kararı
ölçülen genişlikten, saf ve testli `shouldStackCustomerActions`
(`customerInfoLayout.ts`, 10 test) ile veriliyor. Düğme grubu ayrı
`CustomerActionButtons`a çıktı (kart 180 satıra dayanmıştı; iki düğme
birbirinin kopyasıydı → tek `ActionButton`).

**Cihazda doğrulanan ölçüler (dp).** 1280dp: Telefon 254, Adres 351.5
(oran 1.384 ≈ 1.4 ✓), Ara 954..1065, Konum 1075.5..1186 — ikisi de
y 112.5..168.5, yani etiket satırıyla AYNI hizada ve yükseklik 56 (§7b);
grup 232 genişlik, ⋮ 1196.5..1240.5 (44x44) hemen sağında. Genişlik
taraması: 1280/1060/1050 yan yana · 1040/1030/1020/1010/1000/950/900
yığılmış → geçiş **1040-1050dp ekran** arasında. 58 karakterlik adreste
sütun şişmiyor (351.5 sabit, metin iki satıra sarıyor), düğmeler yerinde.
Telefon/adres `null` iken yerleşim aynı, düğmeler görünürde pasif. "Ara"
telefon uygulamasını açıyor.

**Not (yeni madde değil):** §7b-3'ün "izlenecek" maddesi tekrar görüldü —
uzun bir metni `adb input text` ile TEK seferde göndermek uygulamayı
yeniden yüklüyor (`Running "main"`, RAM deposu sıfırlanıyor); aynı metin
parça parça yazılınca 0 yeniden yükleme. Yerel çökme/JS hatası yok. PM'in
şüphesini (ölçüm aracı davranışı) destekliyor.

## Tur 1c — Sipariş + ölçü bağlantısı (contract §6, §7b, §7c, §7c-2, §8)

**Tur 1b kapandı** (contract §7b-4, `9c71152`). Kutular PM tarafından açıldı
(2026-09-16). Sıra contract'ın kendi kuralı: **önce tip, sonra ekran** (§6).
§7c-2 dev'in karar vermesi gereken dört yeri çiviledi — oraya bak, kafadan
çözme. Contract dışına çıkma ihtiyacı doğarsa dur, PM'e dön.

### 1c-1 — Veri ve store (contract §6)

- [x] `Order` tipi (§6 birebir): `id` · `customerId` · `number` · `mode` · `status` · `orderDate` · `deliveryDate` · `modelNo` · `note` · `rooms`. Adlar İngilizce, `null` semantiği korunur (boş alan `null`, `""` ya da `0` değil) — `src/domain/order.ts`
- [x] `deliveryDate`/`modelNo`/`note` **boş doğar, bu turda düzenlenmez** (§6) — ölü alan değil, `Order` bütünlüğü için var
- [x] Sipariş numarası "mevcut en büyük + 1" — `Oda N` kuralının aynısı (FAZ0 §7b), saf fonksiyon, **testli** (boş liste, tek sipariş, en büyüğü esas alma, araya silinmiş numara) — `nextOrderNumber`, `src/domain/order.test.ts`
- [x] **Store kararı (dev):** müşteri/sipariş ayrı store mu aynı store mu — karar **gerekçesiyle buraya yazılır** (§6 açıkça dev kararı bırakıyor)

  **Karar: `customerStore` ayrı kalır; `Order` + `Room` aynı store'a (`measurementStore`) girer, yeni bir `orderStore` açılmaz.**

  Gerekçe: müşteri CRUD'u (ad/telefon/adres) oda/pencere/ölçü mutasyonlarından
  tamamen bağımsız bir yaşam döngüsü — birbirini hiç çağırmıyorlar, ayrı
  tutmak DRY'ı bozmuyor, tam tersi ayrı tutmamak gereksiz bağ kurardı.
  Ama **sipariş ile oda ayrı store'larda yaşasaydı** aynı veri (`Room[]`) iki
  yerde depolanır ve elle senkronlanırdı (biri "çalışma kopyası", biri
  "kalıcı kopya") — bu tam olarak `preserveIdentity`/`mutate()`'in G8'den beri
  kaçındığı şey: tek doğruluk kaynağı. `measurementStore` zaten oda/pencere
  mutasyonunun, geçmiş yığınının (oda başına undo/redo) ve satır içi düzenleme
  durumunun TEK yeri; "sipariş" bu hiyerarşiye yalnızca bir üst indeks
  ekliyor (hangi siparişin oda listesi aktif). O yüzden `orders: Order[]` ve
  `selectedOrderId` `measurementStore`a eklendi; `rooms`/`selectedRoomId` gibi
  var olan alanlar SEÇİLİ siparişin `rooms`unun **aynası** oldu (her oda/pencere
  mutasyonu ikisini aynı `set()` çağrısında birlikte yazıyor — bkz.
  `syncOrderRooms`, `measurementStore.ts`). Store'un dosya/hook adı bilerek
  DEĞİŞMEDİ (`useMeasurementStore` kalıyor): 8 ekran dosyası (`MeasurementScreen`,
  `RoomList`, `CanvasContent`, `TopBar`, ...) bunu doğrudan `state.rooms` /
  `state.selectedRoomId` ile okuyor; yeniden adlandırmak yalnız import satırlarını
  değiştirmek için ekran dosyalarına dokunmayı gerektirirdi — bu tur ekran
  dosyası açmıyor (görev sınırı). Bedeli dürüstçe: `measurementStore` artık
  hem sipariş hem oda sorumluluğu taşıyor, tek dosya büyüdü; Tur 1c-3 ekranları
  gerçekten bağlayınca bu isim ve olası bir dosya bölünmesi PM'e sorulacak
  bir sonraki adım.
- [x] Odalar siparişin altına taşınır; `measurementStore`un köksüz oda tutması biter. Geçiş **davranış değiştirmez** — 74 eski test hiç değişmeden geçiyor (yalnız `resetStore()` artık bir varsayılan sipariş açıyor)
- [x] Seçili sipariş yokken ölçü ekranı **açılmaz** (§8) — veri katmanında: `addRoom()` `selectedOrderId === null` iken no-op + `null` döner (testli); ekranın kendi navigasyon koruması (route guard) **Tur 1c-3'ün işi**, burada yalnız saf `canOpenMeasurementScreen()` (`src/domain/order.ts`, testli) hazırlandı ki 1c-3 kuralı kafadan yazmasın
- [x] Sipariş A'da eklenen oda sipariş B'de görünmez — **testlenir** (§8) — `measurementStore.test.ts`, "sipariş bağlamı" describe bloğu
- [x] Geri al / ileri al yığını sipariş değişince **karışmaz** — **testlenir** (FAZ0 §7m G10b, oda başına yığın kuralı bozulmadan) — aynı describe blokta, iki siparişte çapraz undo/redo senaryosu

**Dev notu — `MeasurementScreen`e dokunmadan çalışır kalması (görev sınırı, PM'e bilgi):**
Ekran dosyası açılmadı/UI değişmedi ama `demoOrderContext.ts`e (zaten "GEÇİCİ"
işaretli bir köprü dosyası) bir `useEnsureDemoOrderSelected()` kancası eklendi
ve `MeasurementScreen.tsx`e TEK satır (`useEnsureDemoOrderSelected();`) olarak
bağlandı. Gerekçe: `addRoom` artık seçili sipariş gerektiriyor, ama ekranın
kendisi Tur 1c-3'e kadar hiçbir siparişe bağlanmıyor — bu kanca olmasa
`perdeapp://measurement` derin bağlantısı (PM'in duman testi yolu) tamamen
işlevsiz kalırdı. Kanca yalnız "seçili sipariş yoksa bir tane aç" yapıyor,
görünür hiçbir şeyi değiştirmiyor; Tur 1c-3 gerçek sipariş bağlamını
bağlayınca kalkacak. Cihazda duman testiyle doğrulandı (aşağıda).

### 1c-2 — Sipariş listesi (contract §7b, §7c-2)

- [x] "+ Yeni Sipariş" üst şeritte çizilir (Tur 1b'de bilerek yoktu, §3) — listedeki yeşil düğmeyle aynı ölçüler
- [x] Düğme **hiçbir şey sormaz** (§7c): siparişi anında oluşturur (`orderDate` bugün, `mode` `'detailed'`, `status` `'draft'`) ve **doğrudan ölçü ekranını** açar
- [x] Tablo (§7b): **Sipariş · Tarih · Oda · Özet · Durum** — "Tutar" sütunu **YOK** (§2/1)
- [x] Özet metni saf fonksiyondan türer, elle yazılmaz: ürün tiplerinin tekil listesi + pencere sayısı ("Tül, Fon, Stor · 8 pencere"). **Sıra `ProductType` bildirim sırası** (§7c-2/1), **testli**
- [x] Hiç pencere yokken özet **`—`** basar (§7c-2/2 — §7b'nin "Ölçü alınıyor"u bununla değişti, rozetle çakışıyordu)
- [x] Durum rozeti iki durum: `draft` → "Taslak", `measuring` → "Ölçü alınıyor". "Tamamlandı" ve "Eksik ölçü var" **çizilmez** (§7b)
- [x] Başlık satırı: solda "Siparişler · N"; N=0 iken sağdaki "Son sipariş …" **çizilmez** (§7c-2/4)
- [x] Satırın tamamı dokunulabilir → o siparişin ölçü ekranı (§7b)
- [x] Boş durum: tablo yerine "Bu müşterinin siparişi yok." + kesikli "+ Yeni Sipariş"
- [x] Yerleşim: genişlik `flexGrow`a ya da `flex-wrap`e bırakılmaz — **ölçülür** (§7b-4'ün dersi, aynı hata iki kez çıktı)

**Dev notu — üçüncü "ölçülmeden yerleşim" hatası, bu turda cihazda yakalanıp düzeltildi:**
`orderTableLayout.ts`teki `computeOrderSummaryColumnWidth` ilk sürümde satırın
kendi `px-[18px]` iç boşluğunu hesaba katmıyordu — dış kapsayıcının (`onLayout`)
TAM genişliğini sütun toplamına eşitliyordu. Satır sol iç boşluktan (18dp)
başlayıp dış kapsayıcının tam genişliği kadar uzayınca sağdan 18dp taşıyordu;
taşan kısmı tablonun `overflow-hidden`ı kırpıyordu. `uiautomator` ile ölçüldü
(1280dp cihaz): "Durum" sütunu 190dp yerine 171dp çıktı. Düzeltme:
`ORDER_ROW_HORIZONTAL_PADDING` (18) sabitinin İKİ katı hesaptan düşülüyor —
`customerInfoLayout.ts`teki `shouldStackCustomerActions`in bilinen sabitleri
açıkça çıkarma kalıbının aynısı. Düzeltme sonrası yeniden ölçüldü: "Durum"
tam 190dp (`[2104,516][2484,544]` px → dp, 18dp sağ boşlukla). Ayrıntı ve
regresyon testi `orderTableLayout.ts`/`orderTableLayout.test.ts`te.

**Dev notu — Zustand sonsuz render döngüsü (cihazda çöktü, düzeltildi):**
`CustomerDetailScreen`de ilk sürüm `useMeasurementStore((state) =>
state.orders.filter(...))` yazıyordu — selector her çağrıda YENİ bir dizi
referansı üretiyordu. Zustand `useSyncExternalStore` üstüne kurulu; `getSnapshot`
her seferinde farklı referans dönünce React "Maximum update depth exceeded"
ile sonsuz render döngüsüne giriyor (cihazda `Render Error` ekranı olarak
görüldü). Düzeltme: selector STABİL `state.orders`u döner, filtreleme render
gövdesinde yapılır (`CustomerDetailScreen.tsx`).

#### 1c-2d — PM cihaz doğrulamasında çıkan (contract §7c-3)

- [x] **Müşteri listesindeki kart sipariş verisini gösterir** (§7a): son sipariş tarihi ve "N sipariş" rozeti gerçek veriden gelir. **"—" ve "0 sipariş" yalnız siparişi OLMAYAN müşterinin hâlidir**, varsayılan değil — şu an 1 siparişli müşteride bile "—"/"0 sipariş" basıyor (cihazda ölçüldü). Hesap 1c-2'de yazıldı ve testli (`mostRecentOrderDate`, sipariş sayısı); iş yalnız kartı besleyen prop'u bağlamak, **yeni kural yok**. `CustomerCard`ın JSDoc'undaki "sipariş verisi geldiğinde prop'a çevrilir" notu bu turda kapanır
- [x] Kart sipariş sayısını `measurementStore`dan okurken selector **yeni referans üretmez** (§7c-4: `state.orders.filter(...)` doğrudan selector içinde = sonsuz render döngüsü, 1c-2'de cihazda yaşandı) — `CustomersScreen` stabil `state.orders`ı okur, filtreleme `CustomerGrid`in render gövdesinde müşteri başına yapılır (`38bab8e`)

### 1c-3 — Ölçü ekranı sipariş bağlamına girer (contract §8)

- [x] Üst barın solunda geri düğmesi (48x48, §7b ile aynı) → müşteri detayı (sipariş listesi orada yaşıyor, ayrı bir "sipariş ekranı" yok). **iPad'de bu TEK çıkış yolu** — donanım geri tuşu yok (§5b). Android'de donanım tuşu da aynı işi yapar; iOS'ta kenardan kaydırma açık bırakılır (`gestureEnabled` kapatılmaz) — cihazda ölçüldü: buton `[35,19][131,115]` px = 48x48dp (2560px/1280dp = 2x ölçek)
- [x] Başlık gerçek müşteri adı, 22 (G10g'de düzeltilen boyut korunur)
- [x] Alt satır: "Sipariş #N · Ölçü alınıyor · <oda adı>" — Faz 0'ın sabit "Kazım Yıldırım"ı gider — cihazda doğrulandı: "Sipariş #1 · Ölçü alınıyor · Oda 1"
- [x] İlk oda eklenince durum `'measuring'` olur; **geri dönmez** (§7c-2/3), **testli** (`measurementStore.test.ts`, "Tur 1c-3" describe bloğu, 4 yeni test)
- [x] "N ölçü eksik" hapı yerinde kalır (FAZ0 §7j)
- [x] "Siparişi Tamamla" için boş bırakılan yer **hâlâ boş kalır** — yer tutucu konmaz (§8)
- [x] Ekranın navigasyon koruması: seçili sipariş yokken ekran açılmaz (§8). 1c-1 saf `canOpenMeasurementScreen()`i hazırladı, kural kafadan yazılmadı — `app/measurement.tsx` seçili sipariş yoksa `/customers`a yönlendiriyor
- [x] **1c-1'in aynası kaldırılır (borç ödemesi, contract §6b).** `state.rooms` artık `orders`ın kopyası değil, `deriveRooms(orders, selectedOrderId)` ile TÜRETİLİYOR; `syncOrderRooms` ve ikili yazım gitti. **Store'un adı değişmedi** (`measurementStore`, PM kararı §6b)
- [x] **Geçici köprü öldü:** `demoOrderContext.ts` tamamen silindi (hem `useEnsureDemoOrderSelected()` hem `customerName` sabiti). `MeasurementScreen`de bu dosyadan kalan import yok

### 1c-4 — Bitiş çizgisi (contract §3)

- [x] Uçtan uca cihazda: **müşteri eklendi → siparişi açıldı → ölçü ekranı o siparişin içinde açıldı → geri dönünce sipariş listede duruyor** — `uiautomator` ile adım adım doğrulandı (soğuk açılış → "Ayse Test" oluşturuldu → "Sipariş #1" açıldı → "Oda 1" eklendi, durum "measuring" → geri düğmesiyle detaya dönüldü, tablo "Ölçü alınıyor" rozetiyle Sipariş #1'i gösteriyor)
- [x] İki ayrı sipariş açıldı (#1, #2), birine pencere eklendi, diğerine geçildi — odalar KARIŞMADI (#1 boş kaldı, #2'de "2 ölçü eksik" hapı); #1'de pencere eklenip **Geri Al** ile geri alındı, sipariş değiştirilip #2'nin durumu (kendi penceresi) bozulmadan geri dönüldü, **İleri Al** #1'in penceresini doğru geri getirdi — geri al/ileri al yığını sipariş değişince bozulmadı (kritik regresyon, cihazda doğrulandı)
- [x] Müşteri kartı gerçek sipariş verisini gösteriyor (1c-2d): "16.09.2026" / "1 sipariş"

> **TUR 1 KAPANDI — 2026-09-16** (contract §8b). Bitiş çizgisi cihazda
> yürütüldü: müşteri eklendi → siparişi açıldı → ölçü ekranı o siparişin
> içinde açıldı → geri düğmesiyle dönünce sipariş listede duruyor. 330 test.
> Siparişler arası izolasyon ve geri al/ileri al yığını ayna kaldırıldıktan
> sonra da bozulmadı (cihazda iki siparişle çapraz denendi). §6b'nin ayna
> borcu ödendi, `demoOrderContext` silindi.
>
> **Ödenmemiş tek borç:** `/measurement` route'u parametresiz (contract §8c) —
> vault'un "her screen kendi param'ını okur" kuralına bilinçli sapma. Ödeme
> tetiği **kalıcılık (SQLite) turu**, önce değil.

## Tur 2 — Mod seçimi + Hızlı Ölçü

- [x] Tur 1 kapanınca PM contract ekini yazar (veri modeli genişlemesi dahil, contract §9-6) — **contract §10, 2026-09-17**

> Kaynak: `contracts/SIPARIS_AKISI_CONTRACT.md` §10. Değerler oradan; PDF'ten
> değer çıkarılmaz. Her alt başlık **ayrı commit**, commit öncesi `npx tsc
> --noEmit` + `npx jest` yeşil. Dev push etmez.

### 2a — Veri modeli + saf fonksiyonlar + store (ekran YOK)

- [x] `Order` ayrımlı birleşime döner: `DetailedOrder` (`rooms`) | `QuickOrder` (`groups`), `QuickGroup`, `QuickPane` (§10b). `rooms`a dokunan mevcut her yer daraltılır; **davranış değişmez**, mevcut 330 test geçer (`bf212c5`)
- [x] `nextRoomName` önek alan tek fonksiyona çevrilip `src/lib/`e taşınır; `Oda N` testleri aynen geçer, `Grup N` testleri eklenir (§10c/1) (`bf212c5`)
- [x] `src/domain/quickMeasurement.ts`: grup ekle/yeniden adlandır (boş ad korur)/sil, göz ekle/değiştir/sil (`sortIndex` yeniden sıralanır), grup toplamı + toplam genişlik (`null` yayılır, `totalWidth` sözleşmesi yeniden kullanılır), göz adedi (`null` dahil), eksik ölçü sayısı (gözsüz grup 0) — hepsi testli (§10c/2-6) (`bf212c5`)
- [x] Doğrulama verisi testte: Üst Taraf 12 göz → **675**, Alt Taraf 11 göz → **642**, toplam **1317**, 23 adet (tasarımın 667,5/641,5/1.309'u yanlış, §10c) (`bf212c5`)
- [x] Durum: ilk göz eklenince `measuring`; grup ekleme/ad/yükseklik durumu değiştirmez; gözler silinince geri dönmez — testli (§10c/7) (`bf212c5`)
- [x] `orderSummary` moda göre: hızlıda `—` / `N göz`, detaylı değişmez (§10c/8) (`bf212c5`)
- [x] `canOpenMeasurementScreen` sipariş nesnesini alır: yok **ya da hızlı** → `false` (§10d) (`bf212c5`)
- [x] Store: `createOrder(customerId, mode)` — hızlı sipariş "Grup 1" ile doğar, `selectedOrderId` kurmaz; hızlı eylemler `orderId` alır; `updateQuickOrder` hızlı olmayan siparişte no-op, detaylı eylemler hızlı siparişte no-op — **iki yön testli** (§10i) (`bf212c5`)

**Dev notu (2a, `bf212c5`) — contract'ta sessiz kalınan, dev kararı verilen üç yer:**

1. **`QuickGroup`/`QuickPane` `src/domain/order.ts`te tanımlı**, ayrı bir dosyada değil. Contract §10b bu tipleri `Order`la aynı blokta gösteriyordu; `Order` birleşimi zaten bunlara referans veriyor, ayrı dosyaya bölmek yalnız ekstra bir import zinciri ekler, kazanç yok.
2. **`order.ts` ↔ `quickMeasurement.ts` arasındaki döngü tip-only kesildi.** `orderSummary` (`order.ts`) hızlı dalda göz sayısını `paneCount`tan (`quickMeasurement.ts`) okuyor — DRY, ikinci bir sayma yazılmadı. Bunun için `order.ts` bu dosyadan bir DEĞER içe aktarıyor; ters yönde `quickMeasurement.ts` `order.ts`ten yalnız `import type` ile tip alıyor (`QuickGroup`/`QuickPane`). Tip-only içe aktarma derlemede tamamen silindiği için gerçek bir çalışma-zamanı döngüsü oluşmuyor (`quickMeasurement.ts` gerçekte `order.ts`i hiç `require` etmiyor). `tsc`/`jest` bunu doğruladı, ek bir mimari karar gerekmedi.
3. **`createOrder`in `mode` parametresi zorunlu, varsayılansız.** Contract `createOrder(customerId, mode)` yazıyordu ama varsayılan değer bırakıp bırakmama açık değildi. Varsayılan koymadım: iki modun bilinçli bir seçim noktası olması gerekiyor (§10a: "sipariş modu oluşturulurken bir kez seçilir"), varsayılan bir modu gizler. Bedeli: `CustomerDetailScreen.handleAddOrder` ve testlerdeki tüm `createOrder(...)` çağrıları `'detailed'`i açıkça geçecek şekilde güncellendi (davranış değişmedi).

**Ayrıca (bug, contract'ın "iki yön testli" isteğinin ortaya çıkardığı):** `addQuickPane` ilk sürümde `markOrderMeasuring`i moddan bağımsız çağırıyordu — `updateQuickOrder` detaylı bir siparişte grupları no-op bıraksa da, `markOrderMeasuring` yine de o siparişin durumunu `'measuring'`e çevirirdi (§10i'nin "hızlı olmayan siparişte no-op" kuralını yarı yarıya ihlal). "Hızlı eylemler DETAYLI siparişte no-op" testi yazılırken yakalandı, `addQuickPane` artık hedef siparişin `mode === 'quick'` olduğunu işin başında açıkça kontrol ediyor.

**Tek commit'te kalma gerekçesi:** contract "önce nextRoomName taşıma + birleşim, sonra quick domain + store" diye ikiye ayırmayı öneriyordu, ama `order.ts`in `orderSummary`si baştan `quickMeasurement.ts`teki `paneCount`e bağımlı (yukarıdaki madde 2) — birleşimi `quickMeasurement.ts` olmadan commit etmek derlemesi bozuk bir ara durum yaratırdı. Tek, tutarlı commit tercih edildi.

#### 2a-d — PM denetiminde çıkan iki düzeltme (contract §10c/§10i)

**1. Grup/göz liste dönüşümleri store'dan `quickMeasurement.ts`e taşındı.**
PM'in denetimi: §10c "Bütün kurallar burada", §10i "eylem gövdeleri saf
fonksiyonları çağıran birkaç satırdır" diyordu; ilk sürümde `addQuickGroup`
vb. eylemlerin gövdesi (yeni grup/göz nesnesi kurma, `filter`/`reindex`)
doğrudan `measurementStore.ts`teydi. Yedi saf fonksiyona taşındı:
`addGroup`, `renameGroup`, `setGroupHeight`, `removeGroup`, `addPane`,
`setPaneWidth`, `removePane` — hepsi TAM `QuickGroup[]` alıp döner (store'un
`updateQuickOrder`una tek satırla geçsin diye), no-op'ta **girdiyle aynı
referansı** döner (`quickMeasurement.test.ts`te 22 yeni test: sortIndex
yeniden sıralama, boş ad korunur, bilinmeyen grup/göz id'sinde referans
eşitliği). `reindex` (`preserveIdentity`in yanına, `src/lib/arrays.ts`)
store ve domain'in ikisi de kullansın diye oraya taşındı, kopyalanmadı.
Satır sayısı: `measurementStore.ts` 1197 → **1139**, `quickMeasurement.ts`
92 → **231**.

**2. Hata düzeltildi — `addQuickPane` bilinmeyen `groupId`de durumu
yanlışlıkla değiştiriyordu.** Önce regresyon testi kırmızıya düşürüldü
("addQuickPane bilinmeyen groupId ile göz eklemez, durum 'draft' kalır"),
sonra düzeltildi: `addPane` artık eşleşen grup yoksa girdiyle AYNI referansı
döndüğü için, store `updateQuickOrder`in sonucunu `state.orders`la
karşılaştırıp (`orders === state.orders`) gerçekten bir şey değişmediyse
`markOrderMeasuring`i hiç ÇAĞIRMIYOR. Aynı kontrol "sipariş hızlı değil"
durumunu da kapsıyor (`updateQuickOrder` zaten o durumda no-op döner) — iki
ayrı kontrol yerine tek bir referans karşılaştırması yeterli oldu.

375 → **398 test** (+22 saf fonksiyon testi, +1 regresyon testi), `tsc`
temiz.

### 2b — Paylaşılan bileşen promosyonu (davranış DEĞİŞMEZ, ayrı commit)

- [x] `NumericKeypad` + `keypadPosition` → `src/components/shared/` (§10h)
- [x] `RoomMenu` + `CustomerInfoMenu` → tek `ActionMenu` (satır listesi prop'u), konum fonksiyonu taşınır ve testleri geçer, iki eski dosya silinir (§10h — Rule of Three)
- [x] Eksik ölçü hapı ve 48x48 geri düğmesi ikinci ekranda gerekecekse aynı adımda `shared/`e
- [x] Ölçü ekranı ve müşteri detayı cihazda **aynı** görünüp çalışıyor (PM doğrular) — **PM 2026-09-17, `eaf2b08`**, `uiautomator` ile: müşteri oluştur → detay geri düğmesi 96px = 48dp · ⋮ `ActionMenu` tek satır "Bilgileri Düzenle" (satır 48dp) → düzenleme kutusu açılıyor · "+ Yeni Sipariş" → ölçü ekranı (2a'nın `createOrder(…, 'detailed')`i) · oda ⋮ iki satır, "Odayı Sil" tehlike tonunda · Düz Pencere → hap "2 ölçü eksik" · tuş takımı `180 + 5 = 185` → hap "1 ölçü eksik", Toplam 185 · geri → tablo "#1 · 1 · 1 pencere · Ölçü alınıyor" · satırdan yeniden açılış veri korunmuş · Geri Al → 2 eksik, İleri Al → 1 eksik

**Dev notu (2b):**

1. **`ActionMenu` satırlarına contract'ta geçmeyen bir `icon` alanı eklendi.**
   Contract §10h satır alanlarını "etiket, `onPress`, isteğe bağlı tehlike
   tonu, erişilebilirlik etiketi" diye sayıyordu, ikon'dan bahsetmiyordu.
   Ama hem `RoomMenu` hem `CustomerInfoMenu` her satırda bir `MaterialIcons`
   glifi çiziyordu (Adı Değiştir/Bilgileri Düzenle → `edit`, Odayı Sil →
   `delete`); ikon'u düşürmek "davranış/görsel DEĞİŞMEZ" kuralını ihlal
   ederdi. `icon` zorunlu bir satır alanı olarak eklendi — geri alınabilir,
   küçük bir ekleme.
2. **Eksik ölçü hapı `text: string` alan bir `MissingPill` oldu, çıplak
   `count: number` değil.** `missingSummaryText` bugün iki parçayı
   birleştirebiliyor ("N ölçü eksik · M perdenin konumu yok" — bkz.
   `src/domain/missing.ts`); saf bileşen yalnız `count` alsaydı bu birleşik
   metni üretemezdi ve detaylı ekranın bugünkü davranışı bozulurdu. `text`
   prop'u hem bunu koruyor hem de Hızlı Ölçü'nün kendi (tek parçalı)
   metnini aynı bileşene vermesine izin veriyor. `MissingSummary` (ölçü
   ekranına özgü, store okuyan kısım) metni hesaplayıp `MissingPill`e
   veriyor.
3. **`BackButton` yeni bir dosya, contract'ta adı geçmiyordu** — §10h
   yalnız "ikinci ekranda kullanılıyorsa aynı kural" diyordu. Geri düğmesi
   zaten bugün `TopBar` ve `CustomerDetailTopBar`da birebir aynı JSX
   kopyasıydı (iki kopya şartı sağlandı), bu yüzden taşındı.

### 2c — Mod seçimi ekranı + tablo dallanması

- [x] `app/new-order/[customerId].tsx` → `src/screens/newOrder/`; geçersiz müşteri → `/customers` (§10d) (`552cbcf`)
- [x] "+ Yeni Sipariş" artık sipariş OLUŞTURMAZ, mod ekranına gider; mod ekranından geri → sipariş yok (§10d/1-3) (`552cbcf`)
- [x] Üst bar alt satırı "<ad> · Sipariş #N", N = `nextOrderNumber` önizlemesi (§10e) (`552cbcf`)
- [x] İki kart §10e değerleriyle; kart genişliği ölçülür (testli saf fonksiyon); açıklama satırı ve "Sonradan değiştirebilirsin." yok (`552cbcf`)
- [x] Tek dokunuş → `createOrder` + `router.replace`; çift dokunma tek sipariş (yöntem + gerekçe buraya) (`552cbcf`)
- [x] Sipariş tablosu: satıra dokunma moda göre dallanır; hızlıda Oda `—` (§10d/4, §10g) (`552cbcf`)

**Dev notları (2c, `552cbcf`):**

1. **Çift dokunma koruması senkron `useRef` bayrağı** — `hasCreatedOrderRef`,
   `debounce`/zaman tabanlı bir çözüm değil. Gerekçe: `createOrder` +
   `router.replace` aynı JS tick'inde senkron çalışıyor (aradan `await` yok),
   risk "zamanlama" değil "aynı ekranda ikinci çağrı" — bayrak bunu kesin
   engelliyor, ekran `replace` ile hemen unmount olduğu için sıfırlamaya da
   gerek yok.
2. **`/quick-measurement/[orderId]` bu turda YALNIZ contract §10d'nin koruma
   kuralını uyguluyor** (sipariş yok ya da `mode !== 'quick'` → `/customers`),
   geçerli durumda boş bir `View` döner — talimatın "en küçük koruma ekranı"
   önerisi. Tur 2d bu dosyanın gövdesini gerçek `QuickMeasurementScreen`le
   değiştirecek, route ve koruma mantığı aynı kalacak.
3. **`ModeVisual`in şekil kutusu yüzde tabanlı `left/top/width/height`**
   (250x120 referans çerçeveye oranlanmış) — piksel sabiti yazılmaz kuralı
   (CLAUDE.md §7) gereği; kutu, kart genişliğine göre orantılı büyüyüp
   küçülüyor, taşmıyor. `FRAME_WIDTH_RATIO` (0.86) contract'ta yazılı değil,
   DEV kararı — görsel alanın içinde referans çerçevenin oranı.
4. **`MODE_CARD_MAX_WIDTH` (400) ve `MODE_CARD_MIN_WIDTH` (260) DEV kararı** —
   contract yalnız "tasarımda 400" diyor, üst/alt sınırı `LAYOUT`
   sabitlerindeki aynı kalıpla (`min`/`max`) tamamladım.

### 2d — Hızlı Ölçü ekranı

- [x] `app/quick-measurement/[orderId].tsx` → `src/screens/quickMeasurement/`; sipariş yok ya da hızlı değil → `/customers` (§10d) (`abc6f83`)
- [x] Üst bar: geri, "Hızlı Ölçü", "<ad> · Sipariş #N", sağda eksik ölçü hapı (0'da yok) (§10f) (`abc6f83`)
- [x] Grup kartı: ad · "N göz" · ⋮ · "Σ … cm" · ortak yükseklik kutusu (`null` → eksik tonu `?`) (§10f) (`abc6f83`)
- [x] Göz ızgarası: sütun sayısı **ölçülür** (`max(4, floor((w+8)/121))`, kart iç boşluğu açıkça düşülür, testli); `formatMeasurement`; `null` hücre `?`; son hücre "+ Genişlik" (§10f) (`abc6f83`)
- [x] "+ Grup Ekle" → `Grup N`, gruba kaydırır; yeni hızlı sipariş "Grup 1" ile açılır (`abc6f83`)
- [x] Otomatik Hesap paneli: `LAYOUT`ta ayrı bölge (320/1366, 260–360); "Göz adedi" · "Toplam genişlik" (§10f) (`abc6f83`)
- [x] Yüksekliğe / göze dokun → tuş takımı, detaylı ekranla birebir davranış (§10f/1-2) (`abc6f83`)
- [x] **Seri giriş:** değer + Tamam → göz eklenir, tuş takımı açık kalır · boş Tamam → kapanır, göz eklenmez · Sil → `?` göz eklenir, seri sürer · arka perde → taslak eklenmez · tuş takımı seri boyunca yer değiştirmez · detaylı ekranın tuş takımı testleri aynen geçer (§10f/3) (`abc6f83`)
- [x] Göze uzun bas → `ActionMenu` "Gözü Sil", onaysız (§10f/4) (`abc6f83`)
- [x] Grup ⋮ → "Adını Değiştir" (satır içi, boş ad korur) · "Grubu Sil" (iki adımlı onay, "<ad> ve içindeki N göz silinir. Geri alınamaz.") · son grup silinebilir (§10f/5-6) (`abc6f83`)

**Dev notları (2d, `abc6f83`):**

1. **Seri giriş `NumericKeypad`e HİÇBİR değişiklik yapılmadan çözüldü** —
   davranışı ve mevcut testleri birebir aynı kaldı, yeni bir `onClear` prop'u
   gerekmedi. `NumericKeypad`in kendi `pressKey` mantığı zaten üç durumu ayırt
   edilebilir kılıyor: "Sil" → `onSubmit(null)` çağrılır, `onClose`
   ÇAĞRILMAZ; boş "Tamam" → yalnız `onClose` çağrılır, `onSubmit` hiç
   çağrılmaz; değerli "Tamam" → `onSubmit(value)`, HEMEN ardından (aynı
   senkron JS tick'inde) `onClose`. `QuickGroupCard`teki `justSubmittedRef`
   bu üçüncü durumu (`onSubmit`i bir `onClose` hemen takip ediyorsa) yakalayıp
   gerçek kapanışa çevirmek yerine seriyi sürdürüyor; bir sonraki mikro-görevde
   (`Promise.resolve().then`) sıfırlanıyor ki SONRAKİ bağımsız bir kapanışı
   (arka perde, geri tuşu, boş Tamam) yanlış yorumlamasın. Kutunun iç durumunu
   sıfırlamak için `key` `group.panes.length`e bağlı — contract'ın izin
   verdiği yol ("key değiştirerek yeniden kurmak kabul"); `fieldRect` ise
   seri başlarken bir kez ölçülüp sabit kalıyor.
2. **⋮ menüsünden "Adını Değiştir" açarken RoomRow'un G10l-1 çözümü AYNEN
   kullanıldı** (kopya yazılmadı): menü kapandıktan bir `requestAnimationFrame`
   sonra `editingName` açılıyor — Android'in "Dialog kapanır kapanmaz klavye
   açtırma" yarışına (native pencere odağının henüz devrolmamış olması)
   yeniden düşülmedi. Cihazda (emülatör) el ile denendi, klavye güvenilir
   açılıyor.
3. **Grup adı düzenleme için `measurementStore`daki `editingRoomId` deseni
   GENELLENMEDİ** — `QuickGroupCard` kendi local `useState`ini kullanıyor
   (yalnız `useInlineTextEdit`in odak mekaniği yeniden kullanılıyor, o zaten
   genel amaçlı tasarlanmıştı). Gerekçe: oda satırındaki store-durumu ihtiyacı
   "iki AYRI component ağacının" (satır listesi + tuval) birbirine sinyal
   göndermesinden doğuyordu; burada tek bir kart kendi menüsünü, tuş takımını
   ve düzenlemesini kendi içinde yönetiyor, çapraz-component kapatma sinyaline
   gerek yok.
4. **Emülatörde el ile denendi** (uiautomator/screencap ile ekran görüntüsü
   alınarak, PM'in resmi cihaz doğrulaması DEĞİL): seri giriş (değer+Tamam,
   Sil, boş Tamam) üç durumda da doğru davrandı, ortak yükseklik yazıldı,
   göz uzun-basıp silindi, grup yeniden adlandırıldı, geri dönünce sipariş
   tablosunda "1 göz" / Oda "—" doğru, aynı müşteride bir detaylı bir hızlı
   sipariş birbirinden bağımsız kaldı.

### 2e — Bitiş çizgisi (PM, cihazda)

- [x] contract §10j'nin 10 adımı cihazda, `uiautomator` ile ölçülerek — **10/10 geçti, PM 2026-09-17** (ayrıntı contract §10l)

#### 2d-d — PM cihaz doğrulamasında çıkan (contract §10l)

- [x] Mod ekranı ve Hızlı Ölçü gövde zemini `canvas` (#EEF1F2), `page` değil
- [x] Otomatik Hesap paneli üst bardan ekran altına tam boy (beyaz zemin + sol kenar)
- [x] Hesap satırlarında etiket ve değer yan yana (`space-between`, dikeyde ortalı)
- [x] `null` ortak yükseklik ve `null` göz hücresindeki `?` eksik ölçü tonunda
- [x] Seri girişte tuş takımı sağ kenara yaslı, üstü üst barın altında, seri boyunca sabit — konum saf fonksiyon + test; tek göz/yükseklik düzenlemesi değişmez
- [x] Seri girişte güncel "+ Genişlik" hücresi vurgulu stilde

---

# Ölçü Modeli v2 — 2026-10-07

> Contract: `contracts/OLCU_MODELI_V2_CONTRACT.md`. Dükkân görüşmesinden sonra
> Hızlı Ölçü, şablonlar, işaretler, korniş/toplama kalkıyor. Pencere Duvar/Cam
> parçaları, sol/sağ yükseklik, ürün başına ölçü. Turlar sırayla, her biri ayrı
> commit. **SQLite bundan sonra.**

## Tur A — Hızlı Ölçü ve mod seçimi kalkar (contract §3a, §4, §5)

- [x] "Yeni Sipariş" → `createOrder(customerId)` → doğrudan `/measurement`, çift dokunma tek sipariş
- [x] `Order` tek tip; `OrderMode`/`QuickOrder`/`QuickGroup`/`QuickPane` ve Hızlı Ölçü eylemleri silindi
- [x] `app/new-order`, `app/quick-measurement`, `src/screens/newOrder`, `src/screens/quickMeasurement`, `quickMeasurement.ts` silindi
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur B — Pencere modeli (contract §2, §2a/1, §2b, §3b–§3e)

- [x] `WidthSegment.kind: 'wall' | 'glass'`, `name` kalktı; etiket "Duvar"/"Cam"
- [x] `Window.leftHeight` + `rightHeight`; `HeightPoint` ve `HeightPointsSection` silindi
- [x] "Pencere Ekle" şablonsuz → D·C·D (`createWindow`); şablon dosyaları silindi
- [x] İşaretler silindi (`mark.ts`, `Mark*`, `toggleMark`); `markGapFill` → `wallFill`
- [x] Panelde "+ Duvar" / "+ Cam", tip etiketine dokununca çevirme (`setSegmentKind`)
- [x] Tuvalde sol/sağ yükseklik çipi; duvar dolgulu, cam ⊓
- [x] `windowMissing` yeni sayım (pencere kısmı)
- [x] tsc temiz · jest geçiyor · emülatörde denendi

### Tur B-d — Cihazda bulunan: çip sıkışması (contract §3e-2)

- [x] `windowWidthUnits(n)` saf + testli; kutu genişliği parça sayısıyla büyür, yükseklik sabit
- [x] `segmentDrawWidths` (orantılı + en küçük genişlik) saf + testli
- [x] `nextWindowPosition` ve tuval geometrisi pencerenin kendi genişliğini kullanıyor
- [x] tsc temiz · jest geçiyor · emülatörde 3 / 5 / 23 parça denendi
- [x] 3e-2 düzeltmesi: gerçek taban kutu genişliği

### Tur B-e — Panel bölümleri açılıp kapanır (contract §3c-2)

- [x] "Genişlik Parçaları" ve "Perdeler" başlıkları dokununca aç/kapat; başlıkta sayı + eksik özeti
- [x] "+ Duvar / + Cam" + Toplam ve "+ Perde Ekle" listenin üstünde, her zaman görünür
- [x] Başlangıç: ≤5 parça açık, ≥6 kapalı (saf fonksiyon + test); çalışırken kendiliğinden kapanmaz
- [x] Aç/kapat store'a ve geri al geçmişine girmez
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur C — Ürünler (contract §2, §2a/2–8, §3f–§3g)

- [x] `ProductLayer` ayrımlı birleşimi (tül / fon / mekanik); `kornis`, `toplama`, `ProductPosition`, `PositionScheme` silindi
- [x] Pencere tülle doğar; tül sil / yeniden ekle
- [x] Fon sol/sağ seçimi, `availableFonSides`, rüstik anahtarı + köşe noktaları
- [x] Stor / Jaluzi / Plise sona eklenir, cam aralığında eşit dilim; jaluzi yatay çizgili
- [x] Ürün ölçü çipleri tuvalde (`setProductSize`), panelde salt okunur
- [x] `windowMissing` ürün kısmı (tül sayılmaz)
- [x] tsc temiz · jest geçiyor · emülatörde denendi

### Tur C-d — Cihazda bulunanlar (contract §3g-2)

- [x] Tuvalde ürün çipi yok; panelde fon/mekanik satırında dokunulabilir G × Y çipleri, tuş takımı etiketi "Sol Fon · Genişlik"
- [x] Fon aşağı doğru incelir (alt = üst × 0,5, iç kenar Bézier, tarama kırpılı, sağ fon ayna)
- [x] Parça çipinin üstünde "D" / "C" harfi
- [x] Tül yarı saydam (0,5); rüstik noktası yarıçap kadar içeride
- [x] Şekil etiketi panelle aynı metin, sığmazsa gösterilmez
- [x] tsc temiz · jest geçiyor · emülatörde denendi

### Tur C-e — Perde adları ve belirgin mekanik (contract §3g-3)

- [x] Tuvalde kısa tip adı (Tül, Fon, Stor, Jaluzi, Plise); fonda üst kenar altında ortalı
- [x] Mekanik kutu: yan boşluk %6 (≥4dp), üst %6, yükseklik gövdenin %60'ı; adlandırılmış sabitler
- [x] tsc temiz · jest geçiyor · emülatörde denendi
- [x] Tül etiketi altta, mekanik etiketi sığmazsa dikey (§3g-3 düzeltmesi)

### Tur C-f — Tül ölçüsü + pencere mekanik sayısıyla genişler (contract §3g-4)

- [x] `TulLayer.width/height` (null doğar), panelde tül G × Y çipleri (nötr boş görünüm), eksik sayımına girmez
- [x] Tülün geçerli genişliği `tul.width ?? totalWidth` saf + testli
- [x] `MECH_SLOT_DP` ("JALUZİ" yatay sığar), cam aralığı ≥ m × slot, pencere genişler; saf + testli
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur D — Not (contract §3h, §4 `setNote`)

- [x] `note: string | null` → `Window`, `WidthSegment`, üç ürün tipi; `setNote` + `normalizeOptionalText`
- [x] Parça / ürün satırı ve panel başlığında ⋮ menü: "Not Ekle" / "Notu Düzenle"
- [x] Ortak `NoteSheet`: Kaydet / Vazgeç / Notu Sil
- [x] Tuvalde ana renk "!" işareti (22dp görünen, 44pt hedef), dokununca `NoteSheet`
- [x] Geri al / ileri al; değişmeyen kayıt geçmişe girmez
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur C-g — Mekanikler tür başına satır (contract §3g-5)

- [x] `mechanicalRows` saf + testli (ilk görünme sırası, satır içi eklenme sırası); veri ve panel sırası değişmez
- [x] Satır başına eşit dilim; genişlik en kalabalık satıra göre (`max satır × MECH_SLOT_DP`), saf + testli
- [x] `bodyHeightFactor` (0/1 → 1, 2 → 1,16, 3 → 1,56) ve adlandırılmış oran sabitleri, testli
- [x] `windowFrameHeight(win, baseBoxDp)`: çizim, isabet testi, içerik boyutu, görünüme getirme pencere başına
- [x] Tül etiketi son satırın altındaki şeritte; dikey "JALUZİ" + not işareti en dar ekranda satır kutusuna sığıyor (test)
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Bitiş — PM cihazda (contract §6a, 14 adım)

- [x] SM-X210'da `uiautomator` ile ölçülerek 14/14 (2026-10-08, `6d5e802`; bulgular → Tur E)

## Tur E0 — Tül varsayılan değil (contract §3i-E0)

- [x] `createWindow` `productLayers = []`; testi güncel
- [x] Tül "Perde Ekle"den ekleniyor, pencere başına en fazla bir; tül yokken tuval/eksik sayımı değişmiyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E1 — Parça oranı geri gelir (contract §3i-E1)

- [x] `cappedWeights(weights, maxRatio)` + `MAX_SEGMENT_RATIO = 3`, saf + testli (eşit, tavan, `0` ağırlık, hepsi `0`)
- [x] `requiredDrawWidth` tabanı orantılı (`SLOT_DP × Σ cw / min cw`); eşit ağırlıkta bugünkü `n × SLOT_DP`, testli
- [x] `WindowFrame` ve `requiredDrawWidth` aynı tavanlı ağırlıktan besleniyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E2 — Mekanik bir cama bağlanır (contract §3i-E2)

- [x] `MechanicalLayer.segmentId: string | null`; `nextMechanicalSegmentId`, `glassOrdinal`, `releaseMechanicals` saf + testli
- [x] `addMechanical(windowId, type)` camı `nextMechanicalSegmentId` ile yazıyor (ek adım yok) + `setMechanicalSegment`; geçersiz/değişmeyen değer geçmişe girmez
- [x] `removeSegment` ve `setSegmentKind(→ wall)` bağlı mekanikleri tek adımda "Tüm camlar"a düşürüyor
- [x] Panel: konum metni (2+ camda) ve ⋮ "Camı Değiştir" seçicisi: "Cam N" + genişlik, "Tüm camlar", kaydırılabilir, 44pt
- [x] `mechanicalRows` (tür, kapsam) anahtarıyla; cam başına yerleşim; `bodyHeightFactor` her r için; cam başına genişlik ihtiyacı — hepsi testli
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Bitiş — PM cihazda (contract §6a, 14 adım)

- [x] SM-X210'da `uiautomator` ile ölçülerek 14/14 (2026-10-08, `6d5e802`; bulgular → Tur E)

## Tur E0 — Tül varsayılan değil (contract §3i-E0)

- [x] `createWindow` `productLayers = []`; testi güncel
- [x] Tül "Perde Ekle"den ekleniyor, pencere başına en fazla bir; tül yokken tuval/eksik sayımı değişmiyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E1 — Parça oranı geri gelir (contract §3i-E1)

- [x] `cappedWeights(weights, maxRatio)` + `MAX_SEGMENT_RATIO = 3`, saf + testli (eşit, tavan, `0` ağırlık, hepsi `0`)
- [x] `requiredDrawWidth` tabanı orantılı (`SLOT_DP × Σ cw / min cw`); eşit ağırlıkta bugünkü `n × SLOT_DP`, testli
- [x] `WindowFrame` ve `requiredDrawWidth` aynı tavanlı ağırlıktan besleniyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E2 — Mekanik bir cama bağlanır (contract §3i-E2)

- [x] `MechanicalLayer.segmentId: string | null`; `nextMechanicalSegmentId`, `glassOrdinal`, `releaseMechanicals` saf + testli
- [x] `addMechanical(windowId, type)` camı `nextMechanicalSegmentId` ile yazıyor (ek adım yok) + `setMechanicalSegment`; geçersiz/değişmeyen değer geçmişe girmez
- [x] `removeSegment` ve `setSegmentKind(→ wall)` bağlı mekanikleri tek adımda "Tüm camlar"a düşürüyor
- [x] Panel: konum metni (2+ camda) ve ⋮ "Camı Değiştir" seçicisi: "Cam N" + genişlik, "Tüm camlar", kaydırılabilir, 44pt
- [x] `mechanicalRows` (tür, kapsam) anahtarıyla; cam başına yerleşim; `bodyHeightFactor` her r için; cam başına genişlik ihtiyacı — hepsi testli
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E3 — Fon önde, "FON" aşağıda (contract §3i-E3)

- [ ] Çizim sırası: mekanikler → fon; fon grubu 0,5 opak (`TUL_OPACITY` → `CURTAIN_OPACITY`), rüstik tam opak
- [ ] "FON" etiketi tül şeridinde, fonun o hizadaki genişliğinde ortalı; sığmazsa gizli; tül etiketiyle kesişmiyor (test)
- [ ] Fon not işareti üst kenarın altında, rüstik noktalarının arasında
- [ ] 0–1 camlı pencerede `null` mekanikler kapsam ayrımı olmadan aynı satırda (`mechanicalRows` + `mechanicalSlotNeeds`), testli; veri değişmez
- [ ] tsc temiz · jest geçiyor · emülatörde denendi

## Bitiş — PM cihazda (contract §6b, 13 adım: 0–11 + 10b)

- [x] SM-X210'da `uiautomator` ile ölçülerek 13/13 (2026-10-08, E0–E3 kendi derlemelerinde)

## Tur F — "Tüm camlar" toplu ekleme olur (contract §3j)

- [x] `segmentId === null` ⇔ pencerede cam yok; denetim saf + testli; ilk cam gelince `null` mekanikler ona bağlanır
- [x] `relocateMechanicals` (sol komşu cam, yoksa sağ; aynı tür varsa sil, yoksa taşı; cam kalmazsa `null`) saf + testli; `removeSegment` ve `setSegmentKind(→ wall)` tek adım
- [x] `addMechanicalToEmptyGlasses` + `emptyGlassIds` saf + testli; "Perde Ekle"de "Boş camların hepsine" anahtarı (2+ camda, kapalı doğar, boş cam yoksa pasif)
- [x] "Camı Değiştir"de "Tüm camlar" yok; `setMechanicalSegment` cam varken `null` kabul etmiyor
- [x] Kapsam kavramı kalktı: `mechanicalRows` tür başına, `mechanicalSlotNeeds` cam başına; `isScopeSplit` ve "tümü" kapsamı silindi
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Bitiş — PM cihazda (contract §6c, 10 adım)

- [x] SM-X210'da `uiautomator` ile ölçülerek 10/10 (2026-10-08, `ea3f10c`)

## Tur F2 — Parça listesi eşiği geçince kapanır (contract §3c-2 düzeltmesi)

- [x] Saf fonksiyon (önceki sayı, yeni sayı, elle seçim, şu anki açıklık → yeni açıklık) + testler (5→6, elle açık, 6→7, 6→5, 3→25)
- [x] `PropertiesPanel` pencere başına önceki parça sayısını izliyor; elle seçim varsa dokunmuyor
- [x] `SEGMENTS_OPEN_MAX` (eski SEGMENTS_INITIALLY_OPEN_MAX) adı/JSDoc'u yeni anlamı kapsıyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi
- [x] PM: SM-X210'da 3 parçalı pencereye 22 "+ Cam" → 6. parçada kapanıyor, "+ Perde Ekle" kaydırmadan görünür (2026-10-08, `e1290c4`; elle açılınca açık kalıyor)

---

# Kalıcılık — SQLite — 2026-10-08

Contract: `contracts/archive/KALICILIK_SQLITE_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi.

## Tur S0 — Altyapı (contract §2/K3, K8, K9 · §3 · §7)

- [x] `expo-sqlite` Metro kapalıyken `npx expo install` ile kuruldu, geliştirme derlemesi yeniden kuruldu
- [x] `db.ts` (`Db`, `SqlValue`) · `expoDb.ts` (expo-sqlite'ı import eden TEK dosya; `foreign_keys=ON`, WAL; varsayılan dizin) · `testing/nodeDb.ts` (`node:sqlite`, `@types/node` yok)
- [x] `migrations.ts`: `user_version` + v1 şema (§3 birebir)
- [x] Testler: migrate → v1, ikinci migrate no-op, dört `CHECK` reddi, FK reddi, ölçü `NULL` gidiş-dönüş

## Tur S1 — Satır eşlemesi, yükleme, fark (contract §4, §5, §7)

- [x] `Customer.archivedAt` / `Order.archivedAt` (`null` doğar) + saf süzme yardımcıları, testli
- [x] `rows.ts` · `loadAll.ts` · `diff.ts` · `applyRowOps.ts` · `persister.ts`
- [x] Gidiş-dönüş: tül (ölçüsüz), fon (rüstikli/rüstiksiz), mekanik (camlı / `null`)
- [x] `diffOrders`: aynı referans → `[]`, tek ölçü → tek upsert, silme → torunlarla tombstone, geri gelen → dirilir, ebeveyn önce
- [x] Ana invariant: gerçek store senaryosu, her adımdan sonra flush → `loadAll` store ile derin eşit
- [x] Persister: hata → son yazılmış durum ilerlemez, sonraki flush bekleyeni de yazar

## Tur S2 — Bağlama (contract §4, §6a, K10)

- [x] `hydrate` eylemleri (geçmişe girmez, seçimi sıfırlar) · `startPersistence` (idempotent) · `usePersistenceGate`
- [x] UI-only değişiklikte SQL'e dokunulmuyor (referans kontrolü), testli
- [x] `_layout` kapısı; "Kaydedilemedi" uyarısı (bir kez); "Kayıtlar açılamadı." ekranı
- [x] Emülatör: veri gir → `am force-stop` → aç → yerinde

## Tur S3 — Route (contract §6b)

- [x] `app/measurement.tsx` silindi → `app/orders/[id]/measurement.tsx`; yok/arşivli → `/customers`
- [x] `CustomerDetailScreen` id ile push ediyor; derin bağlantı doğru siparişi açıyor

## Tur S4 — Arşivleme + zorunlu alanlar (contract §6c, §6d)

- [x] Müşteri ⋮ "Arşivle" + iki adımlı onay (sayılı metin, "Geri alınamaz" yok); müşteri + aktif siparişlere aynı `archived_at`, tek yerden
- [x] Sipariş satırı ⋮ (44pt, `orderTableLayout`) "Arşivle" + onay; ⋮ satırın `onPress`ini tetiklemiyor
- [x] Arşivliler liste/arama/"Bu ay"/sayı/son tarih/tabloda yok; `nextOrderNumber` sayıyor
- [x] Ad + telefon + adres boşken Kaydet pasif (yeni ve düzenleme); store da reddediyor

## Bitiş — PM cihazda (contract §8, 12 adım + soğuk açılış ölçümü)

- [x] SM-X210, release APK `946fc11`: 12/12, soğuk açılış farkı yok (2026-10-09; sonuç ve gözlemler contract §8)

---

# Store Refactor — 2026-10-09

Contract: `contracts/archive/STORE_REFACTOR_CONTRACT.md`. Davranış değişmez; test dosyalarına dokunulmaz.

## Tur R — `measurementStore.ts` bölünmesi (contract §2–§5)

- [x] `measurement/types.ts` (arayüz, geçmiş tipleri, `HISTORY_LIMIT`, `StoreContext`) · `measurement/roomTree.ts` (saf yardımcılar)
- [x] `orderActions` · `roomActions` · `windowActions` · `productActions` · `historyActions`; dönüş tipleri `Pick<…>`, kökte `satisfies MeasurementStore`
- [x] Kök `measurementStore.ts` ≤150 satır, yeni dosyalar ≤300 satır (`wc -l` raporda)
- [x] tsc temiz · jest 579/579 · `*.test.ts` diff boş · diff yalnız `src/store/` + TASK.md
- [x] Emülatör duman testi (contract §5)

## Bitiş — PM (contract §6)

- [x] Diff incelemesi + SM-X210 release APK duman testi (2026-10-09, `e72caa7`; sonuç contract §6)

---

# Yedekleme (F1-11) — 2026-10-10

Contract: `contracts/archive/YEDEKLEME_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur B1 — Veritabanı katmanı, UI yok (contract §2–§5, §7/B1)

- [x] `Db.close` · `openDbFile` · `openNodeDb(path?)`
- [x] Migration v2 (`app_meta`) · `CURRENT_SCHEMA_VERSION`
- [x] `src/persistence/backup.ts` · `src/domain/backup.ts`
- [x] `startPersistence`: `getAppDb`, `reloadFromDb`; `backupStore` + açılışta `last_backup_at`
- [x] Testler §7/B1 1–8 (WAL tuzağı, gidiş-dönüş, atomiklik, doğrulama, `last_backup_at`, migration, domain, `reloadFromDb`)
- [x] Emülatör: mevcut veriyle açılış, v1 → v2, müşteriler yerinde (PM 2026-10-10: B1 öncesi kodla v1 DB + müşteri, B1 koduyla açılış → `user_version` 2, `app_meta` boş, müşteri yerinde)

## Tur B2 — Platform + ekran (contract §4, §6, §7/B2)

- [x] Paketler · `backupFiles.ts` · `useBackupActions`
- [x] `BackupPanel` · rail öğesi · hatırlatma şeridi
- [x] `useBackupActions` akış testleri (§7/B2)
- [x] Emülatör: Yedek Al → paylaşım → teyit → "Son yedek: bugün"; Geri Yükle `not-backup` yolu

## Bitiş — PM cihazda (contract §8)

- [x] SM-X210 release APK `13e4961`, §8: 6/6 + adım 7 birim testiyle (2026-10-10; sonuç contract §8)

---

# Tasarım Uyumu — 2026-10-10

Contract: `contracts/archive/TASARIM_UYUMU_CONTRACT.md`. tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur U (contract §2–§5)

- [x] U1 oda listesi kartı: panel beyaz, başlık etiket stili, kart (seçili teal / değil açık + kenar), "N pencere", ⋮ renkleri, düzenleme beyaz metin
- [x] U2 tuval açılışta ve oda değişince bir kez Sığdır (K3)
- [x] U3 "Eşleşen müşteri bulunamadı." üstte
- [x] U4 hepsi arşivliyken "Aktif müşteri yok." (K4)
- [x] Testler §4 · emülatör §5/1–5

## Bitiş — PM cihazda (contract §6)

- [x] SM-X210 release APK `b8cd2b1`, 5/5 (2026-10-10; sonuç contract §6)

---

# Fiyat — 2026-10-10

Contract: `contracts/archive/FIYAT_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur P1: Veri katmanı, UI yok (contract §3, §4, §6)

- [x] Migration v3: `fabrics`, `pleat_types`, `shop_settings`, `product_layers` yeniden kurulumu (`guneslik` + fiyat kolonları)
- [x] `rows.ts` / `loadAll` / persister / `COPY_ORDER`: yeni tablolar, yedek ve geri yükleme dahil
- [x] Tipler: `guneslik`, `GuneslikLayer`, `Pricing`, `catalog.ts` tipleri
- [x] `domain/pricing.ts`, `domain/catalog.ts` saf fonksiyonlar
- [x] `catalogStore` + ürün fiyat eylemleri + otomatik miktar (F4) + `reloadFromDb`
- [x] Testler §6/1–8 (UI dışı)
- [x] Emülatör: verili v2 veritabanı v3'e açılır, kayıtlar yerinde (PM 2026-10-10, release APK, contract §10)

## Tur P2: Kabuk, katalog, ayarlar (contract §5a–§5c)

- [x] Route grubu `(shell)`, `AppShell` / `AppRail`, üç menü öğesi, URL'ler aynı
- [x] Kumaş Kataloğu ekranı + form + arşiv
- [x] Ayarlar: Pile Türleri kartı + Kumaş Payı kartı
- [x] Emülatör §7/P2

## Tur P3: Ölçü ekranı (contract §5d, §5e)

- [x] Güneşlik: seçici, tuval, panel, numaralama
- [x] Ürün satırında fiyat satırı
- [x] "Kumaş ve Fiyat" penceresi (katalog, pile, miktar, birim fiyat)
- [x] Emülatör §7/P3

## Tur P3c: Miktarın formülü (contract §7 P3c)

- [x] C1 `quantityFormula` (tül/fon, güneşlik, mekanik; pay 0; ondalıklı katsayı; `null`)
- [x] C2 miktar kutusu alt metni, beş durum (otomatik eşit / null / ayar değişmiş · elle var / null)
- [x] C4 `PricingModal` kaynaksız üç sayı → `theme/layout.ts` adlı sabit (tasarımdan oran)
- [x] Testler · emülatör §7/P3c (PM, 2026-10-12)

## Bitiş — PM cihazda (contract §8)

- [x] SM-X210 release APK, §8 1–7 (4b dahil) — 7/7 (PM, 2026-10-12)

---

# Fiyat Düzeltme — 2026-10-12

Contract: `contracts/archive/FIYAT_DUZELTME_CONTRACT.md`. tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur R (contract §1, §2)

- [x] D1 yedek onay metni (çevrimdışı uyarısı) + test
- [x] D2 otomatik miktar yalnız girdisi değişen katmanda, testler 1–7
- [x] D3 katalogda aynı marka+model+renk+birim engeli, saf fonksiyon + test + form hatası
- [x] D4 `mergeTextClassName` renk ezme, üç inline yama kalkar, yan etki listesi
- [x] Emülatör §2/1–4 (dev 1, PM 2–4, 2026-10-12)

## Bitiş — PM cihazda (contract §3)

- [x] SM-X210 release APK (PM, 2026-10-12)

---

# Katalog Tablosu — 2026-10-12

Contract: `contracts/archive/KATALOG_TABLO_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] K1 kumaş tablosu kartı içerik kadar, dolunca içinde kayar
- [x] tsc · jest · emülatör §2
- [x] PM: SM-X210 (§3) (2026-10-12)

---

# Katalog Satır Menüsü — 2026-10-12

Contract: `contracts/archive/KATALOG_MENU_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] M1 kumaş satırında ⋮ (Düzenle / Kaldır), pile türleri deseniyle
- [x] tsc · jest · emülatör §3
- [x] PM: SM-X210 (§4) (2026-10-12)

---

# Kumaş Formu — 2026-10-12

Contract: `contracts/archive/KATALOG_FORM_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] F1 düzenleme formundan "Kataloğdan Kaldır" kalkar
- [x] tsc · jest · cihaz §2 (PM tablette, 2026-10-12)
- [x] PM: SM-X210 (§3) (2026-10-12)

---

# Küçük Tur — 2026-10-12

Contract: `contracts/archive/KUCUK_TUR_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] T1 tuvalde perde ölçüsü etiketin yanında (sığmazsa düşer)
- [x] T2 marka/model gruplaması büyük/küçük harf duyarsız
- [x] T3 `FormModal.footerExtra` kalkar
- [x] tsc · jest · emülatör (katalog Tac/tac emülatörde denenmedi, birim testli)
- [x] PM: SM-X210 (2026-10-12)

---

# Kaldır İkonu — 2026-10-12

Contract: `contracts/archive/KALDIR_IKON_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] I1 "Kaldır" menü satırları `delete` ikonu (katalog, pile türleri)
- [x] tsc · jest
- [x] PM: SM-X210 (2026-10-12)

---

# Güncelleme Başlığı — 2026-10-12

Contract: `contracts/archive/GUNCELLEME_BASLIK_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] G1 başlık "Güncelleme Tarihi", tek satır sığıyor
- [x] tsc · jest
- [x] PM: SM-X210 (2026-10-12)

---

# Sipariş Özeti (F1-7) — 2026-10-12

Contract: `contracts/archive/SIPARIS_OZETI_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur O1: Veri + domain (contract §3, §4, §5)

- [x] Migration v4: `orders.discount`, `orders.deposit`, `order_items` tablosu
- [x] `loadAll` / persister / `reloadFromDb` / yedek `COPY_ORDER`
- [x] Tipler + `orderSummary.ts` saf fonksiyonlar (Ö1, Ö3, Ö4)
- [x] Store eylemleri (iskonto, kapora, teslim tarihi, aksesuar ekle/düzenle/sil)
- [x] Testler §5/1–9
- [x] Emülatör: v3 veritabanı v4'e açılır, veri yerinde (release APK `install -r`, müşteri Test + sipariş #1 tül/güneşlik/stor ölçü ekranında yerinde; fiyat tutarları ekranda tek tek bakılmadı, migration testli)

## Bitiş — PM cihazda (contract §6a, 14 adım)

- [x] SM-X210'da `uiautomator` ile ölçülerek 14/14 (2026-10-08, `6d5e802`; bulgular → Tur E)

## Tur E0 — Tül varsayılan değil (contract §3i-E0)

- [x] `createWindow` `productLayers = []`; testi güncel
- [x] Tül "Perde Ekle"den ekleniyor, pencere başına en fazla bir; tül yokken tuval/eksik sayımı değişmiyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E1 — Parça oranı geri gelir (contract §3i-E1)

- [x] `cappedWeights(weights, maxRatio)` + `MAX_SEGMENT_RATIO = 3`, saf + testli (eşit, tavan, `0` ağırlık, hepsi `0`)
- [x] `requiredDrawWidth` tabanı orantılı (`SLOT_DP × Σ cw / min cw`); eşit ağırlıkta bugünkü `n × SLOT_DP`, testli
- [x] `WindowFrame` ve `requiredDrawWidth` aynı tavanlı ağırlıktan besleniyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E2 — Mekanik bir cama bağlanır (contract §3i-E2)

- [x] `MechanicalLayer.segmentId: string | null`; `nextMechanicalSegmentId`, `glassOrdinal`, `releaseMechanicals` saf + testli
- [x] `addMechanical(windowId, type)` camı `nextMechanicalSegmentId` ile yazıyor (ek adım yok) + `setMechanicalSegment`; geçersiz/değişmeyen değer geçmişe girmez
- [x] `removeSegment` ve `setSegmentKind(→ wall)` bağlı mekanikleri tek adımda "Tüm camlar"a düşürüyor
- [x] Panel: konum metni (2+ camda) ve ⋮ "Camı Değiştir" seçicisi: "Cam N" + genişlik, "Tüm camlar", kaydırılabilir, 44pt
- [x] `mechanicalRows` (tür, kapsam) anahtarıyla; cam başına yerleşim; `bodyHeightFactor` her r için; cam başına genişlik ihtiyacı — hepsi testli
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Bitiş — PM cihazda (contract §6a, 14 adım)

- [x] SM-X210'da `uiautomator` ile ölçülerek 14/14 (2026-10-08, `6d5e802`; bulgular → Tur E)

## Tur E0 — Tül varsayılan değil (contract §3i-E0)

- [x] `createWindow` `productLayers = []`; testi güncel
- [x] Tül "Perde Ekle"den ekleniyor, pencere başına en fazla bir; tül yokken tuval/eksik sayımı değişmiyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E1 — Parça oranı geri gelir (contract §3i-E1)

- [x] `cappedWeights(weights, maxRatio)` + `MAX_SEGMENT_RATIO = 3`, saf + testli (eşit, tavan, `0` ağırlık, hepsi `0`)
- [x] `requiredDrawWidth` tabanı orantılı (`SLOT_DP × Σ cw / min cw`); eşit ağırlıkta bugünkü `n × SLOT_DP`, testli
- [x] `WindowFrame` ve `requiredDrawWidth` aynı tavanlı ağırlıktan besleniyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E2 — Mekanik bir cama bağlanır (contract §3i-E2)

- [x] `MechanicalLayer.segmentId: string | null`; `nextMechanicalSegmentId`, `glassOrdinal`, `releaseMechanicals` saf + testli
- [x] `addMechanical(windowId, type)` camı `nextMechanicalSegmentId` ile yazıyor (ek adım yok) + `setMechanicalSegment`; geçersiz/değişmeyen değer geçmişe girmez
- [x] `removeSegment` ve `setSegmentKind(→ wall)` bağlı mekanikleri tek adımda "Tüm camlar"a düşürüyor
- [x] Panel: konum metni (2+ camda) ve ⋮ "Camı Değiştir" seçicisi: "Cam N" + genişlik, "Tüm camlar", kaydırılabilir, 44pt
- [x] `mechanicalRows` (tür, kapsam) anahtarıyla; cam başına yerleşim; `bodyHeightFactor` her r için; cam başına genişlik ihtiyacı — hepsi testli
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E3 — Fon önde, "FON" aşağıda (contract §3i-E3)

- [ ] Çizim sırası: mekanikler → fon; fon grubu 0,5 opak (`TUL_OPACITY` → `CURTAIN_OPACITY`), rüstik tam opak
- [ ] "FON" etiketi tül şeridinde, fonun o hizadaki genişliğinde ortalı; sığmazsa gizli; tül etiketiyle kesişmiyor (test)
- [ ] Fon not işareti üst kenarın altında, rüstik noktalarının arasında
- [ ] 0–1 camlı pencerede `null` mekanikler kapsam ayrımı olmadan aynı satırda (`mechanicalRows` + `mechanicalSlotNeeds`), testli; veri değişmez
- [ ] tsc temiz · jest geçiyor · emülatörde denendi

## Bitiş — PM cihazda (contract §6b, 13 adım: 0–11 + 10b)

- [x] SM-X210'da `uiautomator` ile ölçülerek 13/13 (2026-10-08, E0–E3 kendi derlemelerinde)

## Tur F — "Tüm camlar" toplu ekleme olur (contract §3j)

- [x] `segmentId === null` ⇔ pencerede cam yok; denetim saf + testli; ilk cam gelince `null` mekanikler ona bağlanır
- [x] `relocateMechanicals` (sol komşu cam, yoksa sağ; aynı tür varsa sil, yoksa taşı; cam kalmazsa `null`) saf + testli; `removeSegment` ve `setSegmentKind(→ wall)` tek adım
- [x] `addMechanicalToEmptyGlasses` + `emptyGlassIds` saf + testli; "Perde Ekle"de "Boş camların hepsine" anahtarı (2+ camda, kapalı doğar, boş cam yoksa pasif)
- [x] "Camı Değiştir"de "Tüm camlar" yok; `setMechanicalSegment` cam varken `null` kabul etmiyor
- [x] Kapsam kavramı kalktı: `mechanicalRows` tür başına, `mechanicalSlotNeeds` cam başına; `isScopeSplit` ve "tümü" kapsamı silindi
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Bitiş — PM cihazda (contract §6c, 10 adım)

- [x] SM-X210'da `uiautomator` ile ölçülerek 10/10 (2026-10-08, `ea3f10c`)

## Tur F2 — Parça listesi eşiği geçince kapanır (contract §3c-2 düzeltmesi)

- [x] Saf fonksiyon (önceki sayı, yeni sayı, elle seçim, şu anki açıklık → yeni açıklık) + testler (5→6, elle açık, 6→7, 6→5, 3→25)
- [x] `PropertiesPanel` pencere başına önceki parça sayısını izliyor; elle seçim varsa dokunmuyor
- [x] `SEGMENTS_OPEN_MAX` (eski SEGMENTS_INITIALLY_OPEN_MAX) adı/JSDoc'u yeni anlamı kapsıyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi
- [x] PM: SM-X210'da 3 parçalı pencereye 22 "+ Cam" → 6. parçada kapanıyor, "+ Perde Ekle" kaydırmadan görünür (2026-10-08, `e1290c4`; elle açılınca açık kalıyor)

---

# Kalıcılık — SQLite — 2026-10-08

Contract: `contracts/archive/KALICILIK_SQLITE_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi.

## Tur S0 — Altyapı (contract §2/K3, K8, K9 · §3 · §7)

- [x] `expo-sqlite` Metro kapalıyken `npx expo install` ile kuruldu, geliştirme derlemesi yeniden kuruldu
- [x] `db.ts` (`Db`, `SqlValue`) · `expoDb.ts` (expo-sqlite'ı import eden TEK dosya; `foreign_keys=ON`, WAL; varsayılan dizin) · `testing/nodeDb.ts` (`node:sqlite`, `@types/node` yok)
- [x] `migrations.ts`: `user_version` + v1 şema (§3 birebir)
- [x] Testler: migrate → v1, ikinci migrate no-op, dört `CHECK` reddi, FK reddi, ölçü `NULL` gidiş-dönüş

## Tur S1 — Satır eşlemesi, yükleme, fark (contract §4, §5, §7)

- [x] `Customer.archivedAt` / `Order.archivedAt` (`null` doğar) + saf süzme yardımcıları, testli
- [x] `rows.ts` · `loadAll.ts` · `diff.ts` · `applyRowOps.ts` · `persister.ts`
- [x] Gidiş-dönüş: tül (ölçüsüz), fon (rüstikli/rüstiksiz), mekanik (camlı / `null`)
- [x] `diffOrders`: aynı referans → `[]`, tek ölçü → tek upsert, silme → torunlarla tombstone, geri gelen → dirilir, ebeveyn önce
- [x] Ana invariant: gerçek store senaryosu, her adımdan sonra flush → `loadAll` store ile derin eşit
- [x] Persister: hata → son yazılmış durum ilerlemez, sonraki flush bekleyeni de yazar

## Tur S2 — Bağlama (contract §4, §6a, K10)

- [x] `hydrate` eylemleri (geçmişe girmez, seçimi sıfırlar) · `startPersistence` (idempotent) · `usePersistenceGate`
- [x] UI-only değişiklikte SQL'e dokunulmuyor (referans kontrolü), testli
- [x] `_layout` kapısı; "Kaydedilemedi" uyarısı (bir kez); "Kayıtlar açılamadı." ekranı
- [x] Emülatör: veri gir → `am force-stop` → aç → yerinde

## Tur S3 — Route (contract §6b)

- [x] `app/measurement.tsx` silindi → `app/orders/[id]/measurement.tsx`; yok/arşivli → `/customers`
- [x] `CustomerDetailScreen` id ile push ediyor; derin bağlantı doğru siparişi açıyor

## Tur S4 — Arşivleme + zorunlu alanlar (contract §6c, §6d)

- [x] Müşteri ⋮ "Arşivle" + iki adımlı onay (sayılı metin, "Geri alınamaz" yok); müşteri + aktif siparişlere aynı `archived_at`, tek yerden
- [x] Sipariş satırı ⋮ (44pt, `orderTableLayout`) "Arşivle" + onay; ⋮ satırın `onPress`ini tetiklemiyor
- [x] Arşivliler liste/arama/"Bu ay"/sayı/son tarih/tabloda yok; `nextOrderNumber` sayıyor
- [x] Ad + telefon + adres boşken Kaydet pasif (yeni ve düzenleme); store da reddediyor

## Bitiş — PM cihazda (contract §8, 12 adım + soğuk açılış ölçümü)

- [x] SM-X210, release APK `946fc11`: 12/12, soğuk açılış farkı yok (2026-10-09; sonuç ve gözlemler contract §8)

---

# Store Refactor — 2026-10-09

Contract: `contracts/archive/STORE_REFACTOR_CONTRACT.md`. Davranış değişmez; test dosyalarına dokunulmaz.

## Tur R — `measurementStore.ts` bölünmesi (contract §2–§5)

- [x] `measurement/types.ts` (arayüz, geçmiş tipleri, `HISTORY_LIMIT`, `StoreContext`) · `measurement/roomTree.ts` (saf yardımcılar)
- [x] `orderActions` · `roomActions` · `windowActions` · `productActions` · `historyActions`; dönüş tipleri `Pick<…>`, kökte `satisfies MeasurementStore`
- [x] Kök `measurementStore.ts` ≤150 satır, yeni dosyalar ≤300 satır (`wc -l` raporda)
- [x] tsc temiz · jest 579/579 · `*.test.ts` diff boş · diff yalnız `src/store/` + TASK.md
- [x] Emülatör duman testi (contract §5)

## Bitiş — PM (contract §6)

- [x] Diff incelemesi + SM-X210 release APK duman testi (2026-10-09, `e72caa7`; sonuç contract §6)

---

# Yedekleme (F1-11) — 2026-10-10

Contract: `contracts/archive/YEDEKLEME_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur B1 — Veritabanı katmanı, UI yok (contract §2–§5, §7/B1)

- [x] `Db.close` · `openDbFile` · `openNodeDb(path?)`
- [x] Migration v2 (`app_meta`) · `CURRENT_SCHEMA_VERSION`
- [x] `src/persistence/backup.ts` · `src/domain/backup.ts`
- [x] `startPersistence`: `getAppDb`, `reloadFromDb`; `backupStore` + açılışta `last_backup_at`
- [x] Testler §7/B1 1–8 (WAL tuzağı, gidiş-dönüş, atomiklik, doğrulama, `last_backup_at`, migration, domain, `reloadFromDb`)
- [x] Emülatör: mevcut veriyle açılış, v1 → v2, müşteriler yerinde (PM 2026-10-10: B1 öncesi kodla v1 DB + müşteri, B1 koduyla açılış → `user_version` 2, `app_meta` boş, müşteri yerinde)

## Tur B2 — Platform + ekran (contract §4, §6, §7/B2)

- [x] Paketler · `backupFiles.ts` · `useBackupActions`
- [x] `BackupPanel` · rail öğesi · hatırlatma şeridi
- [x] `useBackupActions` akış testleri (§7/B2)
- [x] Emülatör: Yedek Al → paylaşım → teyit → "Son yedek: bugün"; Geri Yükle `not-backup` yolu

## Bitiş — PM cihazda (contract §8)

- [x] SM-X210 release APK `13e4961`, §8: 6/6 + adım 7 birim testiyle (2026-10-10; sonuç contract §8)

---

# Tasarım Uyumu — 2026-10-10

Contract: `contracts/archive/TASARIM_UYUMU_CONTRACT.md`. tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur U (contract §2–§5)

- [x] U1 oda listesi kartı: panel beyaz, başlık etiket stili, kart (seçili teal / değil açık + kenar), "N pencere", ⋮ renkleri, düzenleme beyaz metin
- [x] U2 tuval açılışta ve oda değişince bir kez Sığdır (K3)
- [x] U3 "Eşleşen müşteri bulunamadı." üstte
- [x] U4 hepsi arşivliyken "Aktif müşteri yok." (K4)
- [x] Testler §4 · emülatör §5/1–5

## Bitiş — PM cihazda (contract §6)

- [x] SM-X210 release APK `b8cd2b1`, 5/5 (2026-10-10; sonuç contract §6)

---

# Fiyat — 2026-10-10

Contract: `contracts/archive/FIYAT_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur P1: Veri katmanı, UI yok (contract §3, §4, §6)

- [x] Migration v3: `fabrics`, `pleat_types`, `shop_settings`, `product_layers` yeniden kurulumu (`guneslik` + fiyat kolonları)
- [x] `rows.ts` / `loadAll` / persister / `COPY_ORDER`: yeni tablolar, yedek ve geri yükleme dahil
- [x] Tipler: `guneslik`, `GuneslikLayer`, `Pricing`, `catalog.ts` tipleri
- [x] `domain/pricing.ts`, `domain/catalog.ts` saf fonksiyonlar
- [x] `catalogStore` + ürün fiyat eylemleri + otomatik miktar (F4) + `reloadFromDb`
- [x] Testler §6/1–8 (UI dışı)
- [x] Emülatör: verili v2 veritabanı v3'e açılır, kayıtlar yerinde (PM 2026-10-10, release APK, contract §10)

## Tur P2: Kabuk, katalog, ayarlar (contract §5a–§5c)

- [x] Route grubu `(shell)`, `AppShell` / `AppRail`, üç menü öğesi, URL'ler aynı
- [x] Kumaş Kataloğu ekranı + form + arşiv
- [x] Ayarlar: Pile Türleri kartı + Kumaş Payı kartı
- [x] Emülatör §7/P2

## Tur P3: Ölçü ekranı (contract §5d, §5e)

- [x] Güneşlik: seçici, tuval, panel, numaralama
- [x] Ürün satırında fiyat satırı
- [x] "Kumaş ve Fiyat" penceresi (katalog, pile, miktar, birim fiyat)
- [x] Emülatör §7/P3

## Tur P3c: Miktarın formülü (contract §7 P3c)

- [x] C1 `quantityFormula` (tül/fon, güneşlik, mekanik; pay 0; ondalıklı katsayı; `null`)
- [x] C2 miktar kutusu alt metni, beş durum (otomatik eşit / null / ayar değişmiş · elle var / null)
- [x] C4 `PricingModal` kaynaksız üç sayı → `theme/layout.ts` adlı sabit (tasarımdan oran)
- [x] Testler · emülatör §7/P3c (PM, 2026-10-12)

## Bitiş — PM cihazda (contract §8)

- [x] SM-X210 release APK, §8 1–7 (4b dahil) — 7/7 (PM, 2026-10-12)

---

# Fiyat Düzeltme — 2026-10-12

Contract: `contracts/archive/FIYAT_DUZELTME_CONTRACT.md`. tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur R (contract §1, §2)

- [x] D1 yedek onay metni (çevrimdışı uyarısı) + test
- [x] D2 otomatik miktar yalnız girdisi değişen katmanda, testler 1–7
- [x] D3 katalogda aynı marka+model+renk+birim engeli, saf fonksiyon + test + form hatası
- [x] D4 `mergeTextClassName` renk ezme, üç inline yama kalkar, yan etki listesi
- [x] Emülatör §2/1–4 (dev 1, PM 2–4, 2026-10-12)

## Bitiş — PM cihazda (contract §3)

- [x] SM-X210 release APK (PM, 2026-10-12)

---

# Katalog Tablosu — 2026-10-12

Contract: `contracts/archive/KATALOG_TABLO_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] K1 kumaş tablosu kartı içerik kadar, dolunca içinde kayar
- [x] tsc · jest · emülatör §2
- [x] PM: SM-X210 (§3) (2026-10-12)

---

# Katalog Satır Menüsü — 2026-10-12

Contract: `contracts/archive/KATALOG_MENU_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] M1 kumaş satırında ⋮ (Düzenle / Kaldır), pile türleri deseniyle
- [x] tsc · jest · emülatör §3
- [x] PM: SM-X210 (§4) (2026-10-12)

---

# Kumaş Formu — 2026-10-12

Contract: `contracts/archive/KATALOG_FORM_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] F1 düzenleme formundan "Kataloğdan Kaldır" kalkar
- [x] tsc · jest · cihaz §2 (PM tablette, 2026-10-12)
- [x] PM: SM-X210 (§3) (2026-10-12)

---

# Küçük Tur — 2026-10-12

Contract: `contracts/archive/KUCUK_TUR_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] T1 tuvalde perde ölçüsü etiketin yanında (sığmazsa düşer)
- [x] T2 marka/model gruplaması büyük/küçük harf duyarsız
- [x] T3 `FormModal.footerExtra` kalkar
- [x] tsc · jest · emülatör (katalog Tac/tac emülatörde denenmedi, birim testli)
- [x] PM: SM-X210 (2026-10-12)

---

# Kaldır İkonu — 2026-10-12

Contract: `contracts/archive/KALDIR_IKON_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] I1 "Kaldır" menü satırları `delete` ikonu (katalog, pile türleri)
- [x] tsc · jest
- [x] PM: SM-X210 (2026-10-12)

---

# Güncelleme Başlığı — 2026-10-12

Contract: `contracts/archive/GUNCELLEME_BASLIK_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] G1 başlık "Güncelleme Tarihi", tek satır sığıyor
- [x] tsc · jest
- [x] PM: SM-X210 (2026-10-12)

---

# Sipariş Özeti (F1-7) — 2026-10-12

Contract: `contracts/archive/SIPARIS_OZETI_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur O1: Veri + domain (contract §3, §4, §5)

- [x] Migration v4: `orders.discount`, `orders.deposit`, `order_items` tablosu
- [x] `loadAll` / persister / `reloadFromDb` / yedek `COPY_ORDER`
- [x] Tipler + `orderSummary.ts` saf fonksiyonlar (Ö1, Ö3, Ö4)
- [x] Store eylemleri (iskonto, kapora, teslim tarihi, aksesuar ekle/düzenle/sil)
- [x] Testler §5/1–9
- [x] Emülatör: v3 veritabanı v4'e açılır, veri yerinde (release APK `install -r`, müşteri Test + sipariş #1 tül/güneşlik/stor ölçü ekranında yerinde; fiyat tutarları ekranda tek tek bakılmadı, migration testli)

## Tur O2: Ekran (contract Ö5–Ö7)

- [ ] Ölçü ekranında "Siparişi Tamamla" → `app/orders/[id]/summary.tsx`
- [ ] Oda grupları + satırlar, aksesuar grubu, tutar kartı
- [ ] Şerit (eksik ölçü / eksik fiyat) + "Eksikleri Gör"
- [ ] İskonto / kapora keypad, teslim tarihi seçici (paket kurulumu Ö3)
- [ ] Aksesuar formu + ⋮ Düzenle / Sil
- [ ] Emülatör §6/O2

## Bitiş — PM cihazda (contract §7)

- [x] SM-X210 release APK, §7 1–6 — 6/6 (PM, 2026-10-12)

---

# Form Klavye — 2026-10-12

Contract: `contracts/archive/FORM_KLAVYE_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] K1 `FormModal`: odaklanan alan klavye açıkken görünür
- [x] tsc · jest · emülatör (aksesuar, kumaş, pile formları)
- [x] PM: SM-X210 (2026-10-12)

---

# Form İleri Tuşu — 2026-10-12

Contract: `contracts/archive/FORM_ILERI_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] İ1 üç formda dönüş tuşu sonraki alana geçer, son alan klavyeyi kapatır
- [x] tsc · jest · emülatör
- [x] PM: SM-X210 (2026-10-12)

---

# Siparişi Kilitle (F1-8) — 2026-10-12

Contract: `contracts/archive/SIPARIS_KILIT_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur L1: Veri + store koruması (contract §3–§5)

- [x] Migration v5 `orders.locked_at` + rows/loadAll/persister/yedek
- [x] `isOrderLocked`, `lockedLabel`, `lockOrder`, `unlockOrder`
- [x] Kilitliyken store koruması (L-b), kapora ve teslim tarihi serbest
- [x] Testler §5/1–5
- [x] Emülatör: v4 → v5 açılır, veri yerinde

## Tur L2: Ekran (contract L-c, L-d, L-e)

- [x] Özet: Siparişi Kilitle (eksik onayı) / Siparişi Düzenlemeye Aç (onaylı), yeşil şerit
- [x] Özet kilitliyken iskonto + aksesuar kilitli, kapora + teslim tarihi açık
- [x] Ölçü ekranı salt okunur + şerit + üst düğme "Sipariş Özeti"
- [x] Rozet "Tamamlandı"
- [x] Emülatör §6/L2

## Bitiş — PM cihazda (contract §7)

- [x] SM-X210 release APK, §7 1–6 — 6/6 (PM, 2026-10-12)

---

# Müşteri Teklifi + İmalat Föyü (F1-9) — 2026-10-13

Contract: `contracts/archive/PDF_BELGE_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur D1: Firma bilgileri (contract §3, B-a)

- [x] Migration v6 `shop_settings.shop_name/shop_address/shop_phone` + rows/loadAll/persister/yedek
- [x] `ShopSettings` üç alan, `setShopInfo`
- [x] Ayarlar: Firma Bilgileri kartı + form, dar ekranda alt alta
- [x] Testler §4/1–3
- [x] Emülatör §5/D1

## Tur D2: Belge (contract B-b … B-k)

- [x] `expo-print` kurulumu (ERESOLVE tuzağı, lockfile kontrolü)
- [x] `summaryRow` çıkarımı, `buildOrderDocument`, baş harf fonksiyonu
- [x] `windowSketch` (SVG), `renderDocumentHtml` + `escapeHtml`, gömülü yazı tipi
- [x] Paylaş / Yazdır, firma adı uyarısı, "Hazırlanıyor…"
- [x] Özet: belge düğmeleri kilitliyken, kilitsizken bilgi metni
- [x] Testler §4/4–8
- [x] Emülatör §5/D2 (uçak modu dahil)

## Bitiş — PM cihazda (contract §6a, 14 adım)

- [x] SM-X210'da `uiautomator` ile ölçülerek 14/14 (2026-10-08, `6d5e802`; bulgular → Tur E)

## Tur E0 — Tül varsayılan değil (contract §3i-E0)

- [x] `createWindow` `productLayers = []`; testi güncel
- [x] Tül "Perde Ekle"den ekleniyor, pencere başına en fazla bir; tül yokken tuval/eksik sayımı değişmiyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E1 — Parça oranı geri gelir (contract §3i-E1)

- [x] `cappedWeights(weights, maxRatio)` + `MAX_SEGMENT_RATIO = 3`, saf + testli (eşit, tavan, `0` ağırlık, hepsi `0`)
- [x] `requiredDrawWidth` tabanı orantılı (`SLOT_DP × Σ cw / min cw`); eşit ağırlıkta bugünkü `n × SLOT_DP`, testli
- [x] `WindowFrame` ve `requiredDrawWidth` aynı tavanlı ağırlıktan besleniyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E2 — Mekanik bir cama bağlanır (contract §3i-E2)

- [x] `MechanicalLayer.segmentId: string | null`; `nextMechanicalSegmentId`, `glassOrdinal`, `releaseMechanicals` saf + testli
- [x] `addMechanical(windowId, type)` camı `nextMechanicalSegmentId` ile yazıyor (ek adım yok) + `setMechanicalSegment`; geçersiz/değişmeyen değer geçmişe girmez
- [x] `removeSegment` ve `setSegmentKind(→ wall)` bağlı mekanikleri tek adımda "Tüm camlar"a düşürüyor
- [x] Panel: konum metni (2+ camda) ve ⋮ "Camı Değiştir" seçicisi: "Cam N" + genişlik, "Tüm camlar", kaydırılabilir, 44pt
- [x] `mechanicalRows` (tür, kapsam) anahtarıyla; cam başına yerleşim; `bodyHeightFactor` her r için; cam başına genişlik ihtiyacı — hepsi testli
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Bitiş — PM cihazda (contract §6a, 14 adım)

- [x] SM-X210'da `uiautomator` ile ölçülerek 14/14 (2026-10-08, `6d5e802`; bulgular → Tur E)

## Tur E0 — Tül varsayılan değil (contract §3i-E0)

- [x] `createWindow` `productLayers = []`; testi güncel
- [x] Tül "Perde Ekle"den ekleniyor, pencere başına en fazla bir; tül yokken tuval/eksik sayımı değişmiyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E1 — Parça oranı geri gelir (contract §3i-E1)

- [x] `cappedWeights(weights, maxRatio)` + `MAX_SEGMENT_RATIO = 3`, saf + testli (eşit, tavan, `0` ağırlık, hepsi `0`)
- [x] `requiredDrawWidth` tabanı orantılı (`SLOT_DP × Σ cw / min cw`); eşit ağırlıkta bugünkü `n × SLOT_DP`, testli
- [x] `WindowFrame` ve `requiredDrawWidth` aynı tavanlı ağırlıktan besleniyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E2 — Mekanik bir cama bağlanır (contract §3i-E2)

- [x] `MechanicalLayer.segmentId: string | null`; `nextMechanicalSegmentId`, `glassOrdinal`, `releaseMechanicals` saf + testli
- [x] `addMechanical(windowId, type)` camı `nextMechanicalSegmentId` ile yazıyor (ek adım yok) + `setMechanicalSegment`; geçersiz/değişmeyen değer geçmişe girmez
- [x] `removeSegment` ve `setSegmentKind(→ wall)` bağlı mekanikleri tek adımda "Tüm camlar"a düşürüyor
- [x] Panel: konum metni (2+ camda) ve ⋮ "Camı Değiştir" seçicisi: "Cam N" + genişlik, "Tüm camlar", kaydırılabilir, 44pt
- [x] `mechanicalRows` (tür, kapsam) anahtarıyla; cam başına yerleşim; `bodyHeightFactor` her r için; cam başına genişlik ihtiyacı — hepsi testli
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E3 — Fon önde, "FON" aşağıda (contract §3i-E3)

- [ ] Çizim sırası: mekanikler → fon; fon grubu 0,5 opak (`TUL_OPACITY` → `CURTAIN_OPACITY`), rüstik tam opak
- [ ] "FON" etiketi tül şeridinde, fonun o hizadaki genişliğinde ortalı; sığmazsa gizli; tül etiketiyle kesişmiyor (test)
- [ ] Fon not işareti üst kenarın altında, rüstik noktalarının arasında
- [ ] 0–1 camlı pencerede `null` mekanikler kapsam ayrımı olmadan aynı satırda (`mechanicalRows` + `mechanicalSlotNeeds`), testli; veri değişmez
- [ ] tsc temiz · jest geçiyor · emülatörde denendi

## Bitiş — PM cihazda (contract §6b, 13 adım: 0–11 + 10b)

- [x] SM-X210'da `uiautomator` ile ölçülerek 13/13 (2026-10-08, E0–E3 kendi derlemelerinde)

## Tur F — "Tüm camlar" toplu ekleme olur (contract §3j)

- [x] `segmentId === null` ⇔ pencerede cam yok; denetim saf + testli; ilk cam gelince `null` mekanikler ona bağlanır
- [x] `relocateMechanicals` (sol komşu cam, yoksa sağ; aynı tür varsa sil, yoksa taşı; cam kalmazsa `null`) saf + testli; `removeSegment` ve `setSegmentKind(→ wall)` tek adım
- [x] `addMechanicalToEmptyGlasses` + `emptyGlassIds` saf + testli; "Perde Ekle"de "Boş camların hepsine" anahtarı (2+ camda, kapalı doğar, boş cam yoksa pasif)
- [x] "Camı Değiştir"de "Tüm camlar" yok; `setMechanicalSegment` cam varken `null` kabul etmiyor
- [x] Kapsam kavramı kalktı: `mechanicalRows` tür başına, `mechanicalSlotNeeds` cam başına; `isScopeSplit` ve "tümü" kapsamı silindi
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Bitiş — PM cihazda (contract §6c, 10 adım)

- [x] SM-X210'da `uiautomator` ile ölçülerek 10/10 (2026-10-08, `ea3f10c`)

## Tur F2 — Parça listesi eşiği geçince kapanır (contract §3c-2 düzeltmesi)

- [x] Saf fonksiyon (önceki sayı, yeni sayı, elle seçim, şu anki açıklık → yeni açıklık) + testler (5→6, elle açık, 6→7, 6→5, 3→25)
- [x] `PropertiesPanel` pencere başına önceki parça sayısını izliyor; elle seçim varsa dokunmuyor
- [x] `SEGMENTS_OPEN_MAX` (eski SEGMENTS_INITIALLY_OPEN_MAX) adı/JSDoc'u yeni anlamı kapsıyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi
- [x] PM: SM-X210'da 3 parçalı pencereye 22 "+ Cam" → 6. parçada kapanıyor, "+ Perde Ekle" kaydırmadan görünür (2026-10-08, `e1290c4`; elle açılınca açık kalıyor)

---

# Kalıcılık — SQLite — 2026-10-08

Contract: `contracts/archive/KALICILIK_SQLITE_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi.

## Tur S0 — Altyapı (contract §2/K3, K8, K9 · §3 · §7)

- [x] `expo-sqlite` Metro kapalıyken `npx expo install` ile kuruldu, geliştirme derlemesi yeniden kuruldu
- [x] `db.ts` (`Db`, `SqlValue`) · `expoDb.ts` (expo-sqlite'ı import eden TEK dosya; `foreign_keys=ON`, WAL; varsayılan dizin) · `testing/nodeDb.ts` (`node:sqlite`, `@types/node` yok)
- [x] `migrations.ts`: `user_version` + v1 şema (§3 birebir)
- [x] Testler: migrate → v1, ikinci migrate no-op, dört `CHECK` reddi, FK reddi, ölçü `NULL` gidiş-dönüş

## Tur S1 — Satır eşlemesi, yükleme, fark (contract §4, §5, §7)

- [x] `Customer.archivedAt` / `Order.archivedAt` (`null` doğar) + saf süzme yardımcıları, testli
- [x] `rows.ts` · `loadAll.ts` · `diff.ts` · `applyRowOps.ts` · `persister.ts`
- [x] Gidiş-dönüş: tül (ölçüsüz), fon (rüstikli/rüstiksiz), mekanik (camlı / `null`)
- [x] `diffOrders`: aynı referans → `[]`, tek ölçü → tek upsert, silme → torunlarla tombstone, geri gelen → dirilir, ebeveyn önce
- [x] Ana invariant: gerçek store senaryosu, her adımdan sonra flush → `loadAll` store ile derin eşit
- [x] Persister: hata → son yazılmış durum ilerlemez, sonraki flush bekleyeni de yazar

## Tur S2 — Bağlama (contract §4, §6a, K10)

- [x] `hydrate` eylemleri (geçmişe girmez, seçimi sıfırlar) · `startPersistence` (idempotent) · `usePersistenceGate`
- [x] UI-only değişiklikte SQL'e dokunulmuyor (referans kontrolü), testli
- [x] `_layout` kapısı; "Kaydedilemedi" uyarısı (bir kez); "Kayıtlar açılamadı." ekranı
- [x] Emülatör: veri gir → `am force-stop` → aç → yerinde

## Tur S3 — Route (contract §6b)

- [x] `app/measurement.tsx` silindi → `app/orders/[id]/measurement.tsx`; yok/arşivli → `/customers`
- [x] `CustomerDetailScreen` id ile push ediyor; derin bağlantı doğru siparişi açıyor

## Tur S4 — Arşivleme + zorunlu alanlar (contract §6c, §6d)

- [x] Müşteri ⋮ "Arşivle" + iki adımlı onay (sayılı metin, "Geri alınamaz" yok); müşteri + aktif siparişlere aynı `archived_at`, tek yerden
- [x] Sipariş satırı ⋮ (44pt, `orderTableLayout`) "Arşivle" + onay; ⋮ satırın `onPress`ini tetiklemiyor
- [x] Arşivliler liste/arama/"Bu ay"/sayı/son tarih/tabloda yok; `nextOrderNumber` sayıyor
- [x] Ad + telefon + adres boşken Kaydet pasif (yeni ve düzenleme); store da reddediyor

## Bitiş — PM cihazda (contract §8, 12 adım + soğuk açılış ölçümü)

- [x] SM-X210, release APK `946fc11`: 12/12, soğuk açılış farkı yok (2026-10-09; sonuç ve gözlemler contract §8)

---

# Store Refactor — 2026-10-09

Contract: `contracts/archive/STORE_REFACTOR_CONTRACT.md`. Davranış değişmez; test dosyalarına dokunulmaz.

## Tur R — `measurementStore.ts` bölünmesi (contract §2–§5)

- [x] `measurement/types.ts` (arayüz, geçmiş tipleri, `HISTORY_LIMIT`, `StoreContext`) · `measurement/roomTree.ts` (saf yardımcılar)
- [x] `orderActions` · `roomActions` · `windowActions` · `productActions` · `historyActions`; dönüş tipleri `Pick<…>`, kökte `satisfies MeasurementStore`
- [x] Kök `measurementStore.ts` ≤150 satır, yeni dosyalar ≤300 satır (`wc -l` raporda)
- [x] tsc temiz · jest 579/579 · `*.test.ts` diff boş · diff yalnız `src/store/` + TASK.md
- [x] Emülatör duman testi (contract §5)

## Bitiş — PM (contract §6)

- [x] Diff incelemesi + SM-X210 release APK duman testi (2026-10-09, `e72caa7`; sonuç contract §6)

---

# Yedekleme (F1-11) — 2026-10-10

Contract: `contracts/archive/YEDEKLEME_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur B1 — Veritabanı katmanı, UI yok (contract §2–§5, §7/B1)

- [x] `Db.close` · `openDbFile` · `openNodeDb(path?)`
- [x] Migration v2 (`app_meta`) · `CURRENT_SCHEMA_VERSION`
- [x] `src/persistence/backup.ts` · `src/domain/backup.ts`
- [x] `startPersistence`: `getAppDb`, `reloadFromDb`; `backupStore` + açılışta `last_backup_at`
- [x] Testler §7/B1 1–8 (WAL tuzağı, gidiş-dönüş, atomiklik, doğrulama, `last_backup_at`, migration, domain, `reloadFromDb`)
- [x] Emülatör: mevcut veriyle açılış, v1 → v2, müşteriler yerinde (PM 2026-10-10: B1 öncesi kodla v1 DB + müşteri, B1 koduyla açılış → `user_version` 2, `app_meta` boş, müşteri yerinde)

## Tur B2 — Platform + ekran (contract §4, §6, §7/B2)

- [x] Paketler · `backupFiles.ts` · `useBackupActions`
- [x] `BackupPanel` · rail öğesi · hatırlatma şeridi
- [x] `useBackupActions` akış testleri (§7/B2)
- [x] Emülatör: Yedek Al → paylaşım → teyit → "Son yedek: bugün"; Geri Yükle `not-backup` yolu

## Bitiş — PM cihazda (contract §8)

- [x] SM-X210 release APK `13e4961`, §8: 6/6 + adım 7 birim testiyle (2026-10-10; sonuç contract §8)

---

# Tasarım Uyumu — 2026-10-10

Contract: `contracts/archive/TASARIM_UYUMU_CONTRACT.md`. tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur U (contract §2–§5)

- [x] U1 oda listesi kartı: panel beyaz, başlık etiket stili, kart (seçili teal / değil açık + kenar), "N pencere", ⋮ renkleri, düzenleme beyaz metin
- [x] U2 tuval açılışta ve oda değişince bir kez Sığdır (K3)
- [x] U3 "Eşleşen müşteri bulunamadı." üstte
- [x] U4 hepsi arşivliyken "Aktif müşteri yok." (K4)
- [x] Testler §4 · emülatör §5/1–5

## Bitiş — PM cihazda (contract §6)

- [x] SM-X210 release APK `b8cd2b1`, 5/5 (2026-10-10; sonuç contract §6)

---

# Fiyat — 2026-10-10

Contract: `contracts/archive/FIYAT_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur P1: Veri katmanı, UI yok (contract §3, §4, §6)

- [x] Migration v3: `fabrics`, `pleat_types`, `shop_settings`, `product_layers` yeniden kurulumu (`guneslik` + fiyat kolonları)
- [x] `rows.ts` / `loadAll` / persister / `COPY_ORDER`: yeni tablolar, yedek ve geri yükleme dahil
- [x] Tipler: `guneslik`, `GuneslikLayer`, `Pricing`, `catalog.ts` tipleri
- [x] `domain/pricing.ts`, `domain/catalog.ts` saf fonksiyonlar
- [x] `catalogStore` + ürün fiyat eylemleri + otomatik miktar (F4) + `reloadFromDb`
- [x] Testler §6/1–8 (UI dışı)
- [x] Emülatör: verili v2 veritabanı v3'e açılır, kayıtlar yerinde (PM 2026-10-10, release APK, contract §10)

## Tur P2: Kabuk, katalog, ayarlar (contract §5a–§5c)

- [x] Route grubu `(shell)`, `AppShell` / `AppRail`, üç menü öğesi, URL'ler aynı
- [x] Kumaş Kataloğu ekranı + form + arşiv
- [x] Ayarlar: Pile Türleri kartı + Kumaş Payı kartı
- [x] Emülatör §7/P2

## Tur P3: Ölçü ekranı (contract §5d, §5e)

- [x] Güneşlik: seçici, tuval, panel, numaralama
- [x] Ürün satırında fiyat satırı
- [x] "Kumaş ve Fiyat" penceresi (katalog, pile, miktar, birim fiyat)
- [x] Emülatör §7/P3

## Tur P3c: Miktarın formülü (contract §7 P3c)

- [x] C1 `quantityFormula` (tül/fon, güneşlik, mekanik; pay 0; ondalıklı katsayı; `null`)
- [x] C2 miktar kutusu alt metni, beş durum (otomatik eşit / null / ayar değişmiş · elle var / null)
- [x] C4 `PricingModal` kaynaksız üç sayı → `theme/layout.ts` adlı sabit (tasarımdan oran)
- [x] Testler · emülatör §7/P3c (PM, 2026-10-12)

## Bitiş — PM cihazda (contract §8)

- [x] SM-X210 release APK, §8 1–7 (4b dahil) — 7/7 (PM, 2026-10-12)

---

# Fiyat Düzeltme — 2026-10-12

Contract: `contracts/archive/FIYAT_DUZELTME_CONTRACT.md`. tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur R (contract §1, §2)

- [x] D1 yedek onay metni (çevrimdışı uyarısı) + test
- [x] D2 otomatik miktar yalnız girdisi değişen katmanda, testler 1–7
- [x] D3 katalogda aynı marka+model+renk+birim engeli, saf fonksiyon + test + form hatası
- [x] D4 `mergeTextClassName` renk ezme, üç inline yama kalkar, yan etki listesi
- [x] Emülatör §2/1–4 (dev 1, PM 2–4, 2026-10-12)

## Bitiş — PM cihazda (contract §3)

- [x] SM-X210 release APK (PM, 2026-10-12)

---

# Katalog Tablosu — 2026-10-12

Contract: `contracts/archive/KATALOG_TABLO_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] K1 kumaş tablosu kartı içerik kadar, dolunca içinde kayar
- [x] tsc · jest · emülatör §2
- [x] PM: SM-X210 (§3) (2026-10-12)

---

# Katalog Satır Menüsü — 2026-10-12

Contract: `contracts/archive/KATALOG_MENU_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] M1 kumaş satırında ⋮ (Düzenle / Kaldır), pile türleri deseniyle
- [x] tsc · jest · emülatör §3
- [x] PM: SM-X210 (§4) (2026-10-12)

---

# Kumaş Formu — 2026-10-12

Contract: `contracts/archive/KATALOG_FORM_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] F1 düzenleme formundan "Kataloğdan Kaldır" kalkar
- [x] tsc · jest · cihaz §2 (PM tablette, 2026-10-12)
- [x] PM: SM-X210 (§3) (2026-10-12)

---

# Küçük Tur — 2026-10-12

Contract: `contracts/archive/KUCUK_TUR_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] T1 tuvalde perde ölçüsü etiketin yanında (sığmazsa düşer)
- [x] T2 marka/model gruplaması büyük/küçük harf duyarsız
- [x] T3 `FormModal.footerExtra` kalkar
- [x] tsc · jest · emülatör (katalog Tac/tac emülatörde denenmedi, birim testli)
- [x] PM: SM-X210 (2026-10-12)

---

# Kaldır İkonu — 2026-10-12

Contract: `contracts/archive/KALDIR_IKON_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] I1 "Kaldır" menü satırları `delete` ikonu (katalog, pile türleri)
- [x] tsc · jest
- [x] PM: SM-X210 (2026-10-12)

---

# Güncelleme Başlığı — 2026-10-12

Contract: `contracts/archive/GUNCELLEME_BASLIK_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] G1 başlık "Güncelleme Tarihi", tek satır sığıyor
- [x] tsc · jest
- [x] PM: SM-X210 (2026-10-12)

---

# Sipariş Özeti (F1-7) — 2026-10-12

Contract: `contracts/archive/SIPARIS_OZETI_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur O1: Veri + domain (contract §3, §4, §5)

- [x] Migration v4: `orders.discount`, `orders.deposit`, `order_items` tablosu
- [x] `loadAll` / persister / `reloadFromDb` / yedek `COPY_ORDER`
- [x] Tipler + `orderSummary.ts` saf fonksiyonlar (Ö1, Ö3, Ö4)
- [x] Store eylemleri (iskonto, kapora, teslim tarihi, aksesuar ekle/düzenle/sil)
- [x] Testler §5/1–9
- [x] Emülatör: v3 veritabanı v4'e açılır, veri yerinde (release APK `install -r`, müşteri Test + sipariş #1 tül/güneşlik/stor ölçü ekranında yerinde; fiyat tutarları ekranda tek tek bakılmadı, migration testli)

## Bitiş — PM cihazda (contract §6a, 14 adım)

- [x] SM-X210'da `uiautomator` ile ölçülerek 14/14 (2026-10-08, `6d5e802`; bulgular → Tur E)

## Tur E0 — Tül varsayılan değil (contract §3i-E0)

- [x] `createWindow` `productLayers = []`; testi güncel
- [x] Tül "Perde Ekle"den ekleniyor, pencere başına en fazla bir; tül yokken tuval/eksik sayımı değişmiyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E1 — Parça oranı geri gelir (contract §3i-E1)

- [x] `cappedWeights(weights, maxRatio)` + `MAX_SEGMENT_RATIO = 3`, saf + testli (eşit, tavan, `0` ağırlık, hepsi `0`)
- [x] `requiredDrawWidth` tabanı orantılı (`SLOT_DP × Σ cw / min cw`); eşit ağırlıkta bugünkü `n × SLOT_DP`, testli
- [x] `WindowFrame` ve `requiredDrawWidth` aynı tavanlı ağırlıktan besleniyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E2 — Mekanik bir cama bağlanır (contract §3i-E2)

- [x] `MechanicalLayer.segmentId: string | null`; `nextMechanicalSegmentId`, `glassOrdinal`, `releaseMechanicals` saf + testli
- [x] `addMechanical(windowId, type)` camı `nextMechanicalSegmentId` ile yazıyor (ek adım yok) + `setMechanicalSegment`; geçersiz/değişmeyen değer geçmişe girmez
- [x] `removeSegment` ve `setSegmentKind(→ wall)` bağlı mekanikleri tek adımda "Tüm camlar"a düşürüyor
- [x] Panel: konum metni (2+ camda) ve ⋮ "Camı Değiştir" seçicisi: "Cam N" + genişlik, "Tüm camlar", kaydırılabilir, 44pt
- [x] `mechanicalRows` (tür, kapsam) anahtarıyla; cam başına yerleşim; `bodyHeightFactor` her r için; cam başına genişlik ihtiyacı — hepsi testli
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Bitiş — PM cihazda (contract §6a, 14 adım)

- [x] SM-X210'da `uiautomator` ile ölçülerek 14/14 (2026-10-08, `6d5e802`; bulgular → Tur E)

## Tur E0 — Tül varsayılan değil (contract §3i-E0)

- [x] `createWindow` `productLayers = []`; testi güncel
- [x] Tül "Perde Ekle"den ekleniyor, pencere başına en fazla bir; tül yokken tuval/eksik sayımı değişmiyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E1 — Parça oranı geri gelir (contract §3i-E1)

- [x] `cappedWeights(weights, maxRatio)` + `MAX_SEGMENT_RATIO = 3`, saf + testli (eşit, tavan, `0` ağırlık, hepsi `0`)
- [x] `requiredDrawWidth` tabanı orantılı (`SLOT_DP × Σ cw / min cw`); eşit ağırlıkta bugünkü `n × SLOT_DP`, testli
- [x] `WindowFrame` ve `requiredDrawWidth` aynı tavanlı ağırlıktan besleniyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E2 — Mekanik bir cama bağlanır (contract §3i-E2)

- [x] `MechanicalLayer.segmentId: string | null`; `nextMechanicalSegmentId`, `glassOrdinal`, `releaseMechanicals` saf + testli
- [x] `addMechanical(windowId, type)` camı `nextMechanicalSegmentId` ile yazıyor (ek adım yok) + `setMechanicalSegment`; geçersiz/değişmeyen değer geçmişe girmez
- [x] `removeSegment` ve `setSegmentKind(→ wall)` bağlı mekanikleri tek adımda "Tüm camlar"a düşürüyor
- [x] Panel: konum metni (2+ camda) ve ⋮ "Camı Değiştir" seçicisi: "Cam N" + genişlik, "Tüm camlar", kaydırılabilir, 44pt
- [x] `mechanicalRows` (tür, kapsam) anahtarıyla; cam başına yerleşim; `bodyHeightFactor` her r için; cam başına genişlik ihtiyacı — hepsi testli
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Tur E3 — Fon önde, "FON" aşağıda (contract §3i-E3)

- [ ] Çizim sırası: mekanikler → fon; fon grubu 0,5 opak (`TUL_OPACITY` → `CURTAIN_OPACITY`), rüstik tam opak
- [ ] "FON" etiketi tül şeridinde, fonun o hizadaki genişliğinde ortalı; sığmazsa gizli; tül etiketiyle kesişmiyor (test)
- [ ] Fon not işareti üst kenarın altında, rüstik noktalarının arasında
- [ ] 0–1 camlı pencerede `null` mekanikler kapsam ayrımı olmadan aynı satırda (`mechanicalRows` + `mechanicalSlotNeeds`), testli; veri değişmez
- [ ] tsc temiz · jest geçiyor · emülatörde denendi

## Bitiş — PM cihazda (contract §6b, 13 adım: 0–11 + 10b)

- [x] SM-X210'da `uiautomator` ile ölçülerek 13/13 (2026-10-08, E0–E3 kendi derlemelerinde)

## Tur F — "Tüm camlar" toplu ekleme olur (contract §3j)

- [x] `segmentId === null` ⇔ pencerede cam yok; denetim saf + testli; ilk cam gelince `null` mekanikler ona bağlanır
- [x] `relocateMechanicals` (sol komşu cam, yoksa sağ; aynı tür varsa sil, yoksa taşı; cam kalmazsa `null`) saf + testli; `removeSegment` ve `setSegmentKind(→ wall)` tek adım
- [x] `addMechanicalToEmptyGlasses` + `emptyGlassIds` saf + testli; "Perde Ekle"de "Boş camların hepsine" anahtarı (2+ camda, kapalı doğar, boş cam yoksa pasif)
- [x] "Camı Değiştir"de "Tüm camlar" yok; `setMechanicalSegment` cam varken `null` kabul etmiyor
- [x] Kapsam kavramı kalktı: `mechanicalRows` tür başına, `mechanicalSlotNeeds` cam başına; `isScopeSplit` ve "tümü" kapsamı silindi
- [x] tsc temiz · jest geçiyor · emülatörde denendi

## Bitiş — PM cihazda (contract §6c, 10 adım)

- [x] SM-X210'da `uiautomator` ile ölçülerek 10/10 (2026-10-08, `ea3f10c`)

## Tur F2 — Parça listesi eşiği geçince kapanır (contract §3c-2 düzeltmesi)

- [x] Saf fonksiyon (önceki sayı, yeni sayı, elle seçim, şu anki açıklık → yeni açıklık) + testler (5→6, elle açık, 6→7, 6→5, 3→25)
- [x] `PropertiesPanel` pencere başına önceki parça sayısını izliyor; elle seçim varsa dokunmuyor
- [x] `SEGMENTS_OPEN_MAX` (eski SEGMENTS_INITIALLY_OPEN_MAX) adı/JSDoc'u yeni anlamı kapsıyor
- [x] tsc temiz · jest geçiyor · emülatörde denendi
- [x] PM: SM-X210'da 3 parçalı pencereye 22 "+ Cam" → 6. parçada kapanıyor, "+ Perde Ekle" kaydırmadan görünür (2026-10-08, `e1290c4`; elle açılınca açık kalıyor)

---

# Kalıcılık — SQLite — 2026-10-08

Contract: `contracts/archive/KALICILIK_SQLITE_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi.

## Tur S0 — Altyapı (contract §2/K3, K8, K9 · §3 · §7)

- [x] `expo-sqlite` Metro kapalıyken `npx expo install` ile kuruldu, geliştirme derlemesi yeniden kuruldu
- [x] `db.ts` (`Db`, `SqlValue`) · `expoDb.ts` (expo-sqlite'ı import eden TEK dosya; `foreign_keys=ON`, WAL; varsayılan dizin) · `testing/nodeDb.ts` (`node:sqlite`, `@types/node` yok)
- [x] `migrations.ts`: `user_version` + v1 şema (§3 birebir)
- [x] Testler: migrate → v1, ikinci migrate no-op, dört `CHECK` reddi, FK reddi, ölçü `NULL` gidiş-dönüş

## Tur S1 — Satır eşlemesi, yükleme, fark (contract §4, §5, §7)

- [x] `Customer.archivedAt` / `Order.archivedAt` (`null` doğar) + saf süzme yardımcıları, testli
- [x] `rows.ts` · `loadAll.ts` · `diff.ts` · `applyRowOps.ts` · `persister.ts`
- [x] Gidiş-dönüş: tül (ölçüsüz), fon (rüstikli/rüstiksiz), mekanik (camlı / `null`)
- [x] `diffOrders`: aynı referans → `[]`, tek ölçü → tek upsert, silme → torunlarla tombstone, geri gelen → dirilir, ebeveyn önce
- [x] Ana invariant: gerçek store senaryosu, her adımdan sonra flush → `loadAll` store ile derin eşit
- [x] Persister: hata → son yazılmış durum ilerlemez, sonraki flush bekleyeni de yazar

## Tur S2 — Bağlama (contract §4, §6a, K10)

- [x] `hydrate` eylemleri (geçmişe girmez, seçimi sıfırlar) · `startPersistence` (idempotent) · `usePersistenceGate`
- [x] UI-only değişiklikte SQL'e dokunulmuyor (referans kontrolü), testli
- [x] `_layout` kapısı; "Kaydedilemedi" uyarısı (bir kez); "Kayıtlar açılamadı." ekranı
- [x] Emülatör: veri gir → `am force-stop` → aç → yerinde

## Tur S3 — Route (contract §6b)

- [x] `app/measurement.tsx` silindi → `app/orders/[id]/measurement.tsx`; yok/arşivli → `/customers`
- [x] `CustomerDetailScreen` id ile push ediyor; derin bağlantı doğru siparişi açıyor

## Tur S4 — Arşivleme + zorunlu alanlar (contract §6c, §6d)

- [x] Müşteri ⋮ "Arşivle" + iki adımlı onay (sayılı metin, "Geri alınamaz" yok); müşteri + aktif siparişlere aynı `archived_at`, tek yerden
- [x] Sipariş satırı ⋮ (44pt, `orderTableLayout`) "Arşivle" + onay; ⋮ satırın `onPress`ini tetiklemiyor
- [x] Arşivliler liste/arama/"Bu ay"/sayı/son tarih/tabloda yok; `nextOrderNumber` sayıyor
- [x] Ad + telefon + adres boşken Kaydet pasif (yeni ve düzenleme); store da reddediyor

## Bitiş — PM cihazda (contract §8, 12 adım + soğuk açılış ölçümü)

- [x] SM-X210, release APK `946fc11`: 12/12, soğuk açılış farkı yok (2026-10-09; sonuç ve gözlemler contract §8)

---

# Store Refactor — 2026-10-09

Contract: `contracts/archive/STORE_REFACTOR_CONTRACT.md`. Davranış değişmez; test dosyalarına dokunulmaz.

## Tur R — `measurementStore.ts` bölünmesi (contract §2–§5)

- [x] `measurement/types.ts` (arayüz, geçmiş tipleri, `HISTORY_LIMIT`, `StoreContext`) · `measurement/roomTree.ts` (saf yardımcılar)
- [x] `orderActions` · `roomActions` · `windowActions` · `productActions` · `historyActions`; dönüş tipleri `Pick<…>`, kökte `satisfies MeasurementStore`
- [x] Kök `measurementStore.ts` ≤150 satır, yeni dosyalar ≤300 satır (`wc -l` raporda)
- [x] tsc temiz · jest 579/579 · `*.test.ts` diff boş · diff yalnız `src/store/` + TASK.md
- [x] Emülatör duman testi (contract §5)

## Bitiş — PM (contract §6)

- [x] Diff incelemesi + SM-X210 release APK duman testi (2026-10-09, `e72caa7`; sonuç contract §6)

---

# Yedekleme (F1-11) — 2026-10-10

Contract: `contracts/archive/YEDEKLEME_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur B1 — Veritabanı katmanı, UI yok (contract §2–§5, §7/B1)

- [x] `Db.close` · `openDbFile` · `openNodeDb(path?)`
- [x] Migration v2 (`app_meta`) · `CURRENT_SCHEMA_VERSION`
- [x] `src/persistence/backup.ts` · `src/domain/backup.ts`
- [x] `startPersistence`: `getAppDb`, `reloadFromDb`; `backupStore` + açılışta `last_backup_at`
- [x] Testler §7/B1 1–8 (WAL tuzağı, gidiş-dönüş, atomiklik, doğrulama, `last_backup_at`, migration, domain, `reloadFromDb`)
- [x] Emülatör: mevcut veriyle açılış, v1 → v2, müşteriler yerinde (PM 2026-10-10: B1 öncesi kodla v1 DB + müşteri, B1 koduyla açılış → `user_version` 2, `app_meta` boş, müşteri yerinde)

## Tur B2 — Platform + ekran (contract §4, §6, §7/B2)

- [x] Paketler · `backupFiles.ts` · `useBackupActions`
- [x] `BackupPanel` · rail öğesi · hatırlatma şeridi
- [x] `useBackupActions` akış testleri (§7/B2)
- [x] Emülatör: Yedek Al → paylaşım → teyit → "Son yedek: bugün"; Geri Yükle `not-backup` yolu

## Bitiş — PM cihazda (contract §8)

- [x] SM-X210 release APK `13e4961`, §8: 6/6 + adım 7 birim testiyle (2026-10-10; sonuç contract §8)

---

# Tasarım Uyumu — 2026-10-10

Contract: `contracts/archive/TASARIM_UYUMU_CONTRACT.md`. tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur U (contract §2–§5)

- [x] U1 oda listesi kartı: panel beyaz, başlık etiket stili, kart (seçili teal / değil açık + kenar), "N pencere", ⋮ renkleri, düzenleme beyaz metin
- [x] U2 tuval açılışta ve oda değişince bir kez Sığdır (K3)
- [x] U3 "Eşleşen müşteri bulunamadı." üstte
- [x] U4 hepsi arşivliyken "Aktif müşteri yok." (K4)
- [x] Testler §4 · emülatör §5/1–5

## Bitiş — PM cihazda (contract §6)

- [x] SM-X210 release APK `b8cd2b1`, 5/5 (2026-10-10; sonuç contract §6)

---

# Fiyat — 2026-10-10

Contract: `contracts/archive/FIYAT_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur P1: Veri katmanı, UI yok (contract §3, §4, §6)

- [x] Migration v3: `fabrics`, `pleat_types`, `shop_settings`, `product_layers` yeniden kurulumu (`guneslik` + fiyat kolonları)
- [x] `rows.ts` / `loadAll` / persister / `COPY_ORDER`: yeni tablolar, yedek ve geri yükleme dahil
- [x] Tipler: `guneslik`, `GuneslikLayer`, `Pricing`, `catalog.ts` tipleri
- [x] `domain/pricing.ts`, `domain/catalog.ts` saf fonksiyonlar
- [x] `catalogStore` + ürün fiyat eylemleri + otomatik miktar (F4) + `reloadFromDb`
- [x] Testler §6/1–8 (UI dışı)
- [x] Emülatör: verili v2 veritabanı v3'e açılır, kayıtlar yerinde (PM 2026-10-10, release APK, contract §10)

## Tur P2: Kabuk, katalog, ayarlar (contract §5a–§5c)

- [x] Route grubu `(shell)`, `AppShell` / `AppRail`, üç menü öğesi, URL'ler aynı
- [x] Kumaş Kataloğu ekranı + form + arşiv
- [x] Ayarlar: Pile Türleri kartı + Kumaş Payı kartı
- [x] Emülatör §7/P2

## Tur P3: Ölçü ekranı (contract §5d, §5e)

- [x] Güneşlik: seçici, tuval, panel, numaralama
- [x] Ürün satırında fiyat satırı
- [x] "Kumaş ve Fiyat" penceresi (katalog, pile, miktar, birim fiyat)
- [x] Emülatör §7/P3

## Tur P3c: Miktarın formülü (contract §7 P3c)

- [x] C1 `quantityFormula` (tül/fon, güneşlik, mekanik; pay 0; ondalıklı katsayı; `null`)
- [x] C2 miktar kutusu alt metni, beş durum (otomatik eşit / null / ayar değişmiş · elle var / null)
- [x] C4 `PricingModal` kaynaksız üç sayı → `theme/layout.ts` adlı sabit (tasarımdan oran)
- [x] Testler · emülatör §7/P3c (PM, 2026-10-12)

## Bitiş — PM cihazda (contract §8)

- [x] SM-X210 release APK, §8 1–7 (4b dahil) — 7/7 (PM, 2026-10-12)

---

# Fiyat Düzeltme — 2026-10-12

Contract: `contracts/archive/FIYAT_DUZELTME_CONTRACT.md`. tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur R (contract §1, §2)

- [x] D1 yedek onay metni (çevrimdışı uyarısı) + test
- [x] D2 otomatik miktar yalnız girdisi değişen katmanda, testler 1–7
- [x] D3 katalogda aynı marka+model+renk+birim engeli, saf fonksiyon + test + form hatası
- [x] D4 `mergeTextClassName` renk ezme, üç inline yama kalkar, yan etki listesi
- [x] Emülatör §2/1–4 (dev 1, PM 2–4, 2026-10-12)

## Bitiş — PM cihazda (contract §3)

- [x] SM-X210 release APK (PM, 2026-10-12)

---

# Katalog Tablosu — 2026-10-12

Contract: `contracts/archive/KATALOG_TABLO_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] K1 kumaş tablosu kartı içerik kadar, dolunca içinde kayar
- [x] tsc · jest · emülatör §2
- [x] PM: SM-X210 (§3) (2026-10-12)

---

# Katalog Satır Menüsü — 2026-10-12

Contract: `contracts/archive/KATALOG_MENU_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] M1 kumaş satırında ⋮ (Düzenle / Kaldır), pile türleri deseniyle
- [x] tsc · jest · emülatör §3
- [x] PM: SM-X210 (§4) (2026-10-12)

---

# Kumaş Formu — 2026-10-12

Contract: `contracts/archive/KATALOG_FORM_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] F1 düzenleme formundan "Kataloğdan Kaldır" kalkar
- [x] tsc · jest · cihaz §2 (PM tablette, 2026-10-12)
- [x] PM: SM-X210 (§3) (2026-10-12)

---

# Küçük Tur — 2026-10-12

Contract: `contracts/archive/KUCUK_TUR_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] T1 tuvalde perde ölçüsü etiketin yanında (sığmazsa düşer)
- [x] T2 marka/model gruplaması büyük/küçük harf duyarsız
- [x] T3 `FormModal.footerExtra` kalkar
- [x] tsc · jest · emülatör (katalog Tac/tac emülatörde denenmedi, birim testli)
- [x] PM: SM-X210 (2026-10-12)

---

# Kaldır İkonu — 2026-10-12

Contract: `contracts/archive/KALDIR_IKON_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] I1 "Kaldır" menü satırları `delete` ikonu (katalog, pile türleri)
- [x] tsc · jest
- [x] PM: SM-X210 (2026-10-12)

---

# Güncelleme Başlığı — 2026-10-12

Contract: `contracts/archive/GUNCELLEME_BASLIK_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] G1 başlık "Güncelleme Tarihi", tek satır sığıyor
- [x] tsc · jest
- [x] PM: SM-X210 (2026-10-12)

---

# Sipariş Özeti (F1-7) — 2026-10-12

Contract: `contracts/archive/SIPARIS_OZETI_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur O1: Veri + domain (contract §3, §4, §5)

- [x] Migration v4: `orders.discount`, `orders.deposit`, `order_items` tablosu
- [x] `loadAll` / persister / `reloadFromDb` / yedek `COPY_ORDER`
- [x] Tipler + `orderSummary.ts` saf fonksiyonlar (Ö1, Ö3, Ö4)
- [x] Store eylemleri (iskonto, kapora, teslim tarihi, aksesuar ekle/düzenle/sil)
- [x] Testler §5/1–9
- [x] Emülatör: v3 veritabanı v4'e açılır, veri yerinde (release APK `install -r`, müşteri Test + sipariş #1 tül/güneşlik/stor ölçü ekranında yerinde; fiyat tutarları ekranda tek tek bakılmadı, migration testli)

## Tur O2: Ekran (contract Ö5–Ö7)

- [ ] Ölçü ekranında "Siparişi Tamamla" → `app/orders/[id]/summary.tsx`
- [ ] Oda grupları + satırlar, aksesuar grubu, tutar kartı
- [ ] Şerit (eksik ölçü / eksik fiyat) + "Eksikleri Gör"
- [ ] İskonto / kapora keypad, teslim tarihi seçici (paket kurulumu Ö3)
- [ ] Aksesuar formu + ⋮ Düzenle / Sil
- [ ] Emülatör §6/O2

## Bitiş — PM cihazda (contract §7)

- [x] SM-X210 release APK, §7 1–6 — 6/6 (PM, 2026-10-12)

---

# Form Klavye — 2026-10-12

Contract: `contracts/archive/FORM_KLAVYE_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] K1 `FormModal`: odaklanan alan klavye açıkken görünür
- [x] tsc · jest · emülatör (aksesuar, kumaş, pile formları)
- [x] PM: SM-X210 (2026-10-12)

---

# Form İleri Tuşu — 2026-10-12

Contract: `contracts/archive/FORM_ILERI_CONTRACT.md`. Dev push etmez, tablete dokunmaz.

- [x] İ1 üç formda dönüş tuşu sonraki alana geçer, son alan klavyeyi kapatır
- [x] tsc · jest · emülatör
- [x] PM: SM-X210 (2026-10-12)

---

# Siparişi Kilitle (F1-8) — 2026-10-12

Contract: `contracts/archive/SIPARIS_KILIT_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur L1: Veri + store koruması (contract §3–§5)

- [x] Migration v5 `orders.locked_at` + rows/loadAll/persister/yedek
- [x] `isOrderLocked`, `lockedLabel`, `lockOrder`, `unlockOrder`
- [x] Kilitliyken store koruması (L-b), kapora ve teslim tarihi serbest
- [x] Testler §5/1–5
- [x] Emülatör: v4 → v5 açılır, veri yerinde

## Tur L2: Ekran (contract L-c, L-d, L-e)

- [x] Özet: Siparişi Kilitle (eksik onayı) / Siparişi Düzenlemeye Aç (onaylı), yeşil şerit
- [x] Özet kilitliyken iskonto + aksesuar kilitli, kapora + teslim tarihi açık
- [x] Ölçü ekranı salt okunur + şerit + üst düğme "Sipariş Özeti"
- [x] Rozet "Tamamlandı"
- [x] Emülatör §6/L2

## Bitiş — PM cihazda (contract §7)

- [x] SM-X210 release APK, §7 1–6 — 6/6 (PM, 2026-10-12)

---

# Müşteri Teklifi + İmalat Föyü (F1-9) — 2026-10-13

Contract: `contracts/archive/PDF_BELGE_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur D1: Firma bilgileri (contract §3, B-a)

- [x] Migration v6 `shop_settings.shop_name/shop_address/shop_phone` + rows/loadAll/persister/yedek
- [x] `ShopSettings` üç alan, `setShopInfo`
- [x] Ayarlar: Firma Bilgileri kartı + form, dar ekranda alt alta
- [x] Testler §4/1–3
- [x] Emülatör §5/D1

## Tur D2: Belge (contract B-b … B-k)

- [x] `expo-print` kurulumu (ERESOLVE tuzağı, lockfile kontrolü)
- [x] `summaryRow` çıkarımı, `buildOrderDocument`, baş harf fonksiyonu
- [x] `windowSketch` (SVG), `renderDocumentHtml` + `escapeHtml`, gömülü yazı tipi
- [x] Paylaş / Yazdır, firma adı uyarısı, "Hazırlanıyor…"
- [x] Özet: belge düğmeleri kilitliyken, kilitsizken bilgi metni
- [x] Testler §4/4–8
- [x] Emülatör §5/D2 (uçak modu dahil)

## Tur D1b: Ayarlar sekmeleri (contract B-l, D2'den sonra)

- [ ] Üstte tam genişlik firma kartı (müşteri detayı deseni), kart içinde "Pile Türleri | Kumaş Payı" sekmeleri, altında içerik
- [ ] Varsayılan Pile Türleri, `?tab=allowance`; "Ayarlar'a Git" Ayarlar'ı açar
- [ ] tsc · jest · emülatör §5/D1b

## Bitiş — PM cihazda (contract §6)

- [x] SM-X210 release APK, §6 1–8 — 8/8 (PM, 2026-10-13)

---

# Rozet düzeni + çizim kırpılması + sol menüde firma — 2026-10-13

Contract: `contracts/archive/ROZET_RAIL_CONTRACT.md`. tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

- [x] R1 dört durumlu rozet (Tamamlandı · Eksik ölçü var · Ölçü alınıyor · Taslak), tek fonksiyon, üst çubuk alt satırı
- [x] R2 pencere çiziminde viewBox kırpılması, viewBox testi
- [x] R3 sol menü firma adı + baş harf ayardan, `shopInitials` `domain/catalog.ts`e
- [x] Testler §3
- [x] Emülatör §4
- [x] PM: SM-X210 §5 — 4/4 (2026-10-13)

---

# Arşiv Arama (F1-10) — 2026-10-13

Contract: `contracts/archive/ARSIV_ARAMA_CONTRACT.md`. Her turda: tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

## Tur A1: Saf arama + arşivden çıkarma (contract A-a, A-b, A-c, A-d, A-f, A-g)

- [x] Eşleşme (ad, telefon rakam, no tam, oda, ürün tipi, kumaş), bölüm kuralı, eşleşme metni, tarih aralığı, sıralama
- [x] Arşivden çıkarma: müşteri (+ aynı damgalı siparişler), sipariş (+ arşivli müşterisi)
- [x] Testler §3/1–7
- [x] Emülatör: mevcut veri açılıyor, davranış değişmedi

## Tur A2: Ekran (contract A-b … A-e)

- [x] Müşteriler + Siparişler bölümleri, sipariş satırı, eşleşme metni
- [x] Tarih çipi (aralık, ×), Arşivdekiler çipi, ⋮ Arşivden Çıkar
- [x] Boş durumda arama çubuğu arşivli kayıt varken görünür
- [x] Emülatör §4/A2

## Bitiş — PM cihazda (contract §5)

- [x] SM-X210 release APK, §5 1–6 — 6/6 (PM, 2026-10-13; A2b + A2c dahil)

---

# Sipariş Başlığı: Model No + Sipariş Notu (F1-4'ün kalanı) — 2026-10-13

Contract: `contracts/archive/SIPARIS_BASLIGI_CONTRACT.md`. tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

- [x] H-a `setOrderModelNo` / `setOrderNote` (kilit korumalı), kalıcılık eşlemesi doğrulandı
- [x] H-b üst çubukta MODEL NO kutusu + form
- [x] H-c SİPARİŞ NOTU kartı (+ Not Ekle / Düzenle, kilitliyken salt okunur)
- [x] H-d belgede yok testi
- [x] Testler §3, emülatör §4
- [x] PM: SM-X210 §5 — 4/4 (2026-10-13)

---

# Çok Kayıtla Hız Ölçümü — 2026-10-13

Contract: `contracts/archive/HIZ_OLCUMU_CONTRACT.md`. Ölçüm turu: ürün kodu commit edilmez (geçici log yerelde kalır), yalnız `scripts/perf/` ve sonuçlar. Dev push etmez, tablete dokunmaz.

- [x] Veri üretici (Y1, Y3, büyük sipariş), sabit tohum, yedek dosyası olarak
- [x] §2 ölçümleri 1–9, emülatör, 5 tekrar
- [x] §6 sonuç tablosu + bulgular
- [x] PM: SM-X210 karşılaştırması — düzeltmeden sonra `archive/ARAMA_HIZI_CONTRACT.md` §8'de (2026-10-13)

---

# Arama ve Liste Hızı — 2026-10-13

Contract: `contracts/archive/ARAMA_HIZI_CONTRACT.md`. Görünüm ve davranış değişmez, yalnız hız. tsc temiz · jest geçiyor · emülatörde ölçüldü. Dev push etmez, tablete dokunmaz.

- [x] H1-a `foldTurkish` yerel ayarsız, eski uygulamayla kâhin testi
- [x] H1-b sipariş/müşteri arama dizini (WeakMap önbellek, kumaş haritası anahtarlı)
- [x] H1-c sorgu bir kez katlanır
- [x] H1-d `useDeferredValue`
- [x] H1 commit
- [x] H2-a/b tek `FlatList`, görünüm aynı (önce/sonra PNG)
- [x] H2-c genişlik bir kez, H2-d sayaç haritası, H2-e memo
- [x] H2 commit
- [x] Testler §3, ölçüm §4, sonuçlar §6
- [x] H3-a sıralamada gün bir kez, H3-b FlatList pencere ayarı, H3-c dizin önceden ısıtılır (§7), H3 commit
- [x] PM: SM-X210 §5 — §8: arama/Arşivdekiler/kaydırma/ölçü ekranı/PDF ✓; Y3'te açılış 3,2 sn ve dev siparişte Özet 1,2 sn ⚠, şimdilik kabul (2026-10-13)

---

# iOS Hazırlığı (Windows'ta yapılabilen) — 2026-10-14

Contract: `contracts/archive/IOS_HAZIRLIK_CONTRACT.md`. Yalnız iPad · geliştirme + dağıtım derlemesi · Apple hesabı şahıs adına. iPad'de doğrulanamaz; kabul: yapılandırma geçerli + Android bozulmadı. tsc temiz · jest geçiyor · emülatörde açıldı. Dev push etmez, tablete dokunmaz, `eas login`/`eas build` çalıştırmaz.

- [x] I-a `app.json`: `isTabletOnly`, `requireFullScreen`, `usesNonExemptEncryption: false`; izin anahtarı taraması §5'e
- [x] I-b `eas.json`: `development` + `preview`, `appVersionSource: remote`
- [x] I-c `expo-dev-client` (ERESOLVE yolu, lockfile farkı kontrol), emülatörde açılış
- [x] I-d iOS dalları okuma denetimi 1–6, bulgular §5'e, yalnız kesin hata düzeltilir
- [x] I-e `expo config` + `expo-doctor` çıktıları §5'e
- [x] §4 iPad test listesi I-d bulgularıyla tamamlandı
- [x] PM: denetim + Android tablette regresyon yok (2026-10-14)
- [ ] PM (iPad gelince): §4 listesi (madde 0: expo-constants + expo-linking ilk EAS derlemesinden önce)

---

# Sözleşme + İmza — 2026-10-15

Contract: `contracts/archive/SOZLESME_IMZA_CONTRACT.md`. Sahibi kararı: Faz 3'ten Faz 1'e, teslimden önce. Metni perdeci girer, hazır madde yok; satıcı da imzalar. tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

- [x] C1-a migration v7 `contract_clauses`, `rows.ts`/`loadAll`/persister/yedek
- [x] C1-b `catalogStore` madde eylemleri (S-c)
- [x] C1-c Ayarlar "Sözleşme Metni" sekmesi + `ContractClausesCard` + form (S-d)
- [x] C1 testler 1–3, emülatör, commit
- [x] C2-a migration v8 `order_contracts`, kalıcılık
- [x] C2-b `signature.ts` (S-i, S-b) + `contract.ts` görünüm modeli (S-e)
- [x] C2-c `signContract` + anlık görüntü (S-f) + `unlockOrder` imza silme ve yeni onay metni (S-g)
- [x] C2-d Sözleşme düğmesi + ön koşul uyarıları + `ContractScreen` (S-e)
- [x] C2-e `SignaturePad` + imza modalı (S-h)
- [x] C2 testler 4–9, emülatör, commit
- [x] C3-a teklif gövdesinin dışarı alınması (teklif çıktısı değişmez)
- [x] C3-b `renderContractHtml` + ek + paylaş/yazdır (S-j)
- [x] C3 testler 10–11, emülatör, commit
- [x] PM: SM-X210 §6 7/7 (2026-10-15)

---

# Teslim Revizeleri A — 2026-10-20

Contract: `contracts/TESLIM_REVIZE_A_CONTRACT.md`. Tablet perdecide, gerçek veri var: migration veriyi korur. tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

- [x] A1-a migration v10 `orders.discount_percent`, `rows.ts`/`loadAll`/persister/yedek (A-a)
- [x] A1-b `orderMoney` yüzde hesabı + `discountDisplay` (A-b, A-c)
- [x] A1-c `setOrderDiscountPercent` + MoneyCard keypad `%` + `max` + canlı TL karşılığı `hint` (A-d)
- [x] A1-d keypad not ve değer satırı sabit yükseklik, tuşlar kaymaz (PM denetimi bulgusu, `ecb1004`)
- [x] A1-e keypad not alanı iki satır sabit (gösterge cümlesi kesilmez, `4e22f7b`)
- [x] A1 testler 1–4, emülatör, commit
- [x] A2-a sipariş notu teklif + föy HTML'inde (A-e)
- [x] A2-b `fileNamePart` + üç belge adı + yazdır yolu `uri` ile (A-f)
- [x] A2-c aksesuarda Hediye, özet + teklif (A-g)
- [x] A2 testler 5–7, emülatör, commit
- [x] A3-a `PricingModal` pile bölümü güneşlikte + `+ Yeni Pile` + `PleatTypeFormBox.onSaved` (A-h 1–3)
- [x] A3-b güneşlik pile hesabı (A-h 4–5)
- [x] A3 test 8, emülatör, commit
- [x] PM: denetim + release APK emülatörde §5 (2026-10-21, yükseltme ff55b87 → 4e22f7b, veri korundu)

---

# Teslim Revizeleri B — 2026-10-20

Contract: `contracts/TESLIM_REVIZE_B_CONTRACT.md`. Önce A biter (A v10, B v11). Tablet perdecide, gerçek veri var: migration veriyi korur. tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

- [x] B1-a migration v11 `product_layers` yeniden kurulum (`rustik` tipi + fon rüstiklerinin dönüşümü, `has_rustik` kalkar, `chain_side`, `included`), tipler, `rows.ts`/`loadAll`/persister/yedek (B-a)
- [x] B1 test 1, commit
- [x] B2-a çift tül: `hasTul` engeli kalkar, `Tül 1/2` etiketleri (B-b)
- [x] B2-b `effectiveTulHeight` + panelde `pencereden` çipi + belge/tuval yazısı (B-c)
- [x] B2-c rüstik ürünü: tip, seçici, uzunluk, fiyat (mt), fon anahtarı kalkar, tuvalde üst köşe noktaları (B-d)
- [x] B2-d panelde ters sıra (B-e)
- [x] B2 testler 2–4, 7, emülatör, commit
- [x] B3 zincir yönü: seçici, eylem, belge/özet etiketi (B-f), test 5, emülatör, commit
- [x] B4-a `included`: anahtar, eylem, `isIncluded` ile hesap/eksik/föy/sözleşme (B-g)
- [x] B4-b özet "Siparişe dahil değil" kartı + teklif bilgi bölümü + çizimden çıkarma (B-h)
- [x] B4 test 6, emülatör, commit
- [ ] PM: denetim + release APK emülatörde §5

---

# Teslim Revizeleri D — 2026-10-20

Contract: `contracts/TESLIM_REVIZE_D_CONTRACT.md`. Migration yok; A/B/C'den bağımsız. tsc temiz · jest geçiyor · emülatörde denendi. Dev push etmez, tablete dokunmaz.

- [x] D1-a müşteriler ve pile en yeni üstte (D-a)
- [x] D1-b sipariş numarası geri verilmez: `orderNumberFloor` (D-b)
- [x] D1 testler 1–2, emülatör, commit
- [x] D2-a menüde Arşiv + Arşiv ekranı (D-c)
- [x] D2-b Müşteriler'den Arşivdekiler çipi kalkar, Arşivden Çıkar taşınır (D-d)
- [x] D2 test 5, emülatör, commit
- [x] D3-a `canDeleteOrder` / `canDeleteCustomer` (D-e)
- [x] D3-b `Kalıcı Olarak Sil` menüsü + onay/engel + `deleteOrder` / `deleteCustomer` (D-f)
- [x] D3 testler 3–4, emülatör, commit
- [x] D4 Model No arayüzden kalkar, veri korunur (D-g), emülatör, commit
- [x] PM: denetim + release APK emülatörde §5 (2026-10-21, ff55b87 → 1ccae4e, arşivli sipariş taşındı, silindi, numara atladı)

---

# Teslim Revize AK — 2026-11-05

Contract: `contracts/TESLIM_REVIZE_AK_CONTRACT.md`. Migration v22. tsc temiz · jest geçiyor. Dev push etmez, emülatöre dokunmaz.

- [x] AK1 `supplyStatus` domain + v22 + satır eşlemesi + store eylemleri + testler, commit
- [x] AK2 özet: satır çipi, aksesuar çipi (kilitte de çalışır), şerit + toplu düğme, belgelerde yok + testler, commit
- [x] AK3-a `expo-notifications` + saf `buildDeliveryReminders` + testler, commit
- [x] AK3-b zamanlayıcı, tetikler, dokunma, Ayarlar → Bildirimler + testler, commit
- [x] PM: denetim + release APK emülatörde §7 (2026-11-05, 1.0.8 üstüne; yedekten geri yükleme ve Samsung pil tasarrufu perdeci kullanımında)

---

# Teslim Revize AL — 2026-11-05

Contract: `contracts/TESLIM_REVIZE_AL_CONTRACT.md`. Migration yok, paket yok. AK ile aynı sürüm. tsc temiz · jest geçiyor. Dev push etmez, emülatöre dokunmaz.

- [x] AL1 durum çipinde aşağı ok, commit
- [x] AL2 `RowChevron` + basılı durum: sipariş tablosu, arama sonuçları, müşteri kartı, katalog, arşiv, aksesuar + testler, commit
- [x] AL3 `logoTrimBounds` + `logoPicker` kırpma + testler, commit
- [x] PM: denetim + release APK emülatörde §6 (2026-11-05, a68a73b)

---

# Teslim Revize AM — 2026-11-05

Contract: `contracts/TESLIM_REVIZE_AM_CONTRACT.md`. Migration yok, paket yok. tsc temiz · jest geçiyor. Dev push etmez, emülatöre dokunmaz.

- [x] AM1 çiftte tek ölçü: saf kural (plise + tül stor, her zaman iki bölmeye, Sil dahil), store, ikinci bölmede ölçü çipi yok + testler, commit
- [x] PM: denetim + release APK emülatörde §4 (2026-11-05, 1.0.10 üstüne, tül storla; çiftli plise ve özet/PDF ekranda denenmedi)

---

# Teslim Revize AN — 2026-11-07

Contract: `contracts/archive/TESLIM_REVIZE_AN_CONTRACT.md`. Migration v23. Paket yok. tsc temiz · jest geçiyor. Dev push etmez, emülatöre dokunmaz.

- [x] AN1 tür farkı ek kalemi (`source: 'variant'`): jaluzi + plise, miktar takibi, çiftte bir kez, föyde yok, migration v23 + testler, commit
- [x] AN2 Ayarlar → Türler (Jaluzi | Plise tablo, birim + tutar satırda), Katalog'dan Türler sekmesi kalkar, fiyat penceresi çip metni + testler, commit
- [x] AN3 ek kalem/aksesuar formunda "Kataloğa da kaydet" + testler, commit
- [x] PM: denetim (AN4–AN6 düzeltmeleri) + release APK emülatörde §5 1–7 ve AN6 26–30 (2026-11-07, teklif + föy önizlemesi dahil)

# Teslim Revize AO — 2026-11-07

Contract: `contracts/archive/TESLIM_REVIZE_AO_CONTRACT.md`. Migration yok. Paket yok. tsc temiz · jest geçiyor. Dev push etmez, emülatöre dokunmaz.

- [x] AO1 ortak hesap satırları (`layerCalcLines`, `quickCalcText`), `MoneyRow.sign`, `withAddonsTotalText` kalkar + testler, commit
- [x] AO2 fiyat penceresi: katlanan adımlar (Katalog → Tür/Pile), sağda Hesap kartı, alt şerit Toplam, hızlı menü kısa formül + testler, commit
- [x] AO3 Sipariş Özeti: ek kalemler perde altında "+", alt toplam, işaretli Tutar Özeti + testler, commit
- [x] AO4 teklif + föy PDF: aynı gruplama, föyde fark yok, eski imzalı görüntü bozulmaz + testler, commit
- [x] PM: denetim + release APK emülatörde §7 (2026-11-07, 1.0.12 üstüne; eski imzalı sözleşme ve eski sipariş tutar sırası yalnız testte; kozmetik açıklar: hesap kartı tutar hizası, + Ek Kalem kaydırmada, boş iskonto/kaporada − işareti)

# Teslim Revize AP — 2026-11-12

Contract: `contracts/TESLIM_REVIZE_AP_CONTRACT.md`. Migration yok. Paket yok. tsc temiz · jest geçiyor. Dev push etmez, emülatöre dokunmaz.

- [x] AP1 fon sabit model: genişlik her zaman gövdenin %25'i (`FON_WIDTH_RATIO`), ölçü yalnız etikette; tuval + PDF aynı + testler, commit

# Teslim Revize AQ — 2026-11-13

Contract: `contracts/TESLIM_REVIZE_AQ_CONTRACT.md`. Migration yok. Paket yok. tsc temiz · jest geçiyor. Dev push etmez, emülatöre dokunmaz.

- [x] AQ1 perde rengi: tül, güneşlik, stor, dikey stor, zebra, tül stor, jaluzi, plise seçeneklerinde Renk (fondaki gibi); tuval + PDF dolgusu, metinde yok + testler, commit
- [x] PM: denetim + release APK emülatörde §3 (2026-11-13, 1.0.14 üstüne yükseltme; açık: koyu fonda FON etiketi okunmuyor)

# Teslim Revize AR — 2026-11-13

Contract: `contracts/TESLIM_REVIZE_AR_CONTRACT.md`. Migration v24. Paket yok. tsc temiz · jest geçiyor. Dev push etmez, emülatöre dokunmaz.

- [x] AR1 ödemeler veri + hesap: `order_payments` (v24), Kalan = Genel Toplam − Kapora − ödemeler, sözleşme Kalan'ı ödemesiz, kilitliyken açık, yedek + testler, commit
- [x] AR2 Sipariş Özeti `+ Ödeme Ekle` / düzelt / sil, teklif PDF'inde ödemeler, föyde para yok + testler, commit
- [x] PM: denetim + release APK emülatörde §3 (2026-11-13, 1.0.14 üstüne yükseltme; açık: koyu fonda FON etiketi okunmuyor)

# Teslim Revize AS — 2026-11-13

Contract: `contracts/TESLIM_REVIZE_AS_CONTRACT.md`. Migration yok. Paket yok. tsc temiz · jest geçiyor. Dev push etmez, emülatöre dokunmaz.

- [x] AS1 renkli fonda etiket zemini (`panelLabelNeedsBackdrop` fonu kapsar), tuval + PDF + testler, commit
- [x] PM: release APK emülatörde §3 (2026-11-13, bordo fonda etiket tuvalde ve föy PDF'inde okunur)

# Teslim Revize AT — 2026-11-14

Contract: `contracts/TESLIM_REVIZE_AT_CONTRACT.md`. Migration yok. Paket yok. tsc temiz · jest geçiyor. Dev push etmez, emülatöre dokunmaz.

- [x] AT1 sözleşmede Alınan Ödeme (tek satır, ödeme varsa) + Kalan = Sipariş Özeti Kalan'ı; ek teklif ödemeleriyle; imzalı görüntüler değişmez + testler, commit
- [x] PM: release APK emülatörde §2 (2026-11-14, 1.0.14 üstüne yükseltme; dört kutu, Kalan = özet Kalan'ı, imzadan sonra ödeme imzalıyı değiştirmez)

# Teslim Revize AU — 2026-11-14

Contract: `contracts/TESLIM_REVIZE_AU_CONTRACT.md`. AT'den sonra. Migration v25. Paket yok. tsc temiz · jest geçiyor. Dev push etmez, emülatöre dokunmaz.

- [x] AU1 ödeme türü veri + satırlar: `order_payments.method`, `orders.deposit_method` (v25, CHECK yok), Nakit · Havale/EFT · Kredi Kartı, zorunlu değil, etiketler, yedek + testler, commit
- [x] AU2 ekran: ödeme penceresinde tür, `+ Ödeme Ekle` yeni ödeme penceresi, kapora penceresi (tutar + tür), teklifte tür + testler, commit
- [x] PM: release APK emülatörde §3 (2026-11-14; ödeme + kapora türü, tür kaldırma, kilitliyken açık, yeniden açılışta duruyor, teklifte tür, sözleşmede yok; yedek geri yükleme yalnız testlerle)

# Teslim Revize AV — 2026-11-22

Contract: `contracts/TESLIM_REVIZE_AV_CONTRACT.md`. AU'dan sonra. Migration yok. Paket yok. tsc temiz · jest geçiyor. Dev push etmez, emülatöre dokunmaz.

- [x] AV1 dar mekanik kutuda ölçü: iki satır dikey etiket adımı (tuval + PDF), yalnız ad son çare + testler, commit
- [x] AV2 fiyat penceresinde `Hepsine Uygula`: aynı penceredeki aynı tip perdelere kayıt, fiyat, birim, tür, pile kopyası (tül stor bölmeye göre), tek mutate, kilitliyken yok + testler, commit

# Teslim Revize AW — 2026-11-22

Contract: `contracts/TESLIM_REVIZE_AW_CONTRACT.md`. AV'den sonra. Migration yok. Paket yok. tsc temiz · jest geçiyor. Dev push etmez, emülatöre dokunmaz.

- [x] AW1 katalogdan seçilen kalem özet kipi: seçili kayıt kartı (Değiştir · Elle Gir), Ad/Birim gizli, Miktar odakta, Birim Fiyat düzenlenebilir; elle giriş ve düzenleme aynı + testler, commit
- [x] AW2 tür adımı pile düzeninde: çipler sarar, "+ Yeni Tür" altta tam genişlik, commit

# Teslim Revize AX — 2026-11-22

Contract: `contracts/TESLIM_REVIZE_AX_CONTRACT.md`. AW'den sonra. Migration yok. Paket yok. tsc temiz · jest geçiyor. Dev push etmez, emülatöre dokunmaz.

- [x] AX Tür ve Pile adımında "+" başlığın sağında sabit (katalog adımındaki ikon düğme), gövdedeki tam genişlik düğmeler kalkar, readOnly'de yok, commit

# Faz 2 — Kimlik K1 (Supabase şema) — 2026-11-27

Contract: `contracts/KIMLIK_SEMASI_CONTRACT.md`. Yalnız `supabase/`, `mobile/`'a dokunulmaz. CLI `npx supabase@3.4.0`. Dev uzak projeye bağlanmaz, push etmez.

- [x] K1 `supabase init` + `companies` / `company_settings` / `members` + `app` yardımcıları + RLS + grant/revoke + `account_status` / `password_changed` / `create_company` + `admin/` sorguları + README + pgTAP testleri (§8, 13 madde), `db reset` + `test db` geçer, commit
- [x] PM: ~~yerel testleri denetle~~ (2026-11-27 geçti, 48 test, migration okundu); sahibiyle `link` + `db push`; deneme hesabı; SQL Editor'da iki firmalı RLS denetimi; push (2026-11-28: uzakta `db push --remote` uygulandı, iki firma açıldı; A ve B birbirini görmüyor (kendi 1 / diğer 0, `account_status` kendi firması), anon `permission denied`; `upcoming_expirations.sql` 8 gün kalan firmayı listeledi. CLI notu: 3.x'te `db push` varsayılan yerel, uzak için `--remote`; ajan algılamasına karşı `--agent no`)

# Faz 2 — Kimlik K2 (tablet girişi) — 2026-11-28

Contract: `contracts/TABLET_GIRIS_CONTRACT.md`. **DEVREDİLDİ (2026-11-30).** Yalnız `mobile/`, migration yok. Paketler (sahibi onayı): supabase-js, url-polyfill, expo-secure-store, aes-js. Derleme anahtarı `EXPO_PUBLIC_AUTH_ENABLED` kapalıyken uygulama bugünküyle aynı. Dev uzak projeye bağlanmaz, push etmez, emülatöre release kurmaz.

- [x] K2a paketler + `.env.example` + `src/remote/` (config, şifreli depo, istemci, auth, account_status, hata eşleme) + `accountAccess.ts` (saat tahmini, İstanbul günü, erişim) + `authStore` + testler (§10: 1, 2, 4–8), commit
- [x] K2b `AuthGate` + Giriş Yap + kilit ekranı (Yeniden Dene) + yönetici uyarı şeridi (rail'li ekranlar) + test 3, commit
- [x] K2c Ayarlar → Hesap sekmesi (yalnız anahtar açıkken) + Parolayı Değiştir, commit
- [x] K2d–K2f PM bulguları: başarılı cevapta saat sınırı sıfırlanır; parola alanında Enter gönderir; önbellek varken açılış ağı beklemez + 8 sn zaman sınırı (çevrimdışı açılış 27 sn → 2,4 sn)
- [x] PM: release APK emülatörde §12 (2026-11-30, Perde_Tablet): anahtar kapalı 1.0.17 üstüne yükseltme + 1–8 geçti (sahibinin hesabıyla); push. **Açık:** §12/9 (kv-store şifreli mi, run-as) yapılamadı — release debuggable değil, debug imzası farklı; K4'te debug test düzeniyle yapılacak

# Faz 2 — Bulut veri şeması K3 — 2026-11-30

Contract: `contracts/BULUT_SEMASI_CONTRACT.md`. **DEVREDİLDİ (2026-11-30).** Yalnız `supabase/`, yeni migration (K1 migration'ı değişmez). Yazma yolu yok (K4). Dev uzak projeye bağlanmaz, push etmez.

- [x] K3a tablolar + fiyat tabloları + `company_settings` alanları + bileşik fk'ler + `stamp_row` + `purge_tombstone` + testler 7–10, 12–14, commit
- [x] K3b RLS + yardımcılar + numara sayacı ve `reserve_order_numbers` + testler 1–6, 11, commit
- [x] PM: migration denetimi (dev sapmaları kabul: katalog bileşik fk, order_prices check, stamp_row definer); yerelde 298/298; sahibiyle `db push --remote --agent no --yes` (2026-11-30); SQL Editor'da 25 tablo: RLS açık, politika 1 (sayaç 0), authenticated yazamaz, anon okuyamaz; push

# Faz 2 — Senkron K4a (sunucu fonksiyonları) — 2026-11-30

Contract: `contracts/SENKRON_SUNUCU_CONTRACT.md`. **DEVREDİLDİ (2026-11-30).** Yalnız `supabase/`, yeni migration. Dev uzak projeye bağlanmaz, push etmez.

- [x] K4a-1 `sync_txid` + `stamp_row` güncellemesi + indeksler + `sync_pull` + testler 12–15, commit
- [x] K4a-2 `sync_push` + testler 1–11, commit
- [x] PM: migration denetimi (dev sapmaları kabul: pull'da sync_txid yok, company_settings update-önce, yük biçimi hatası, ret ayrımı); yerelde 432/432; sahibiyle `db push --remote --agent no --yes` (2026-11-30); SQL Editor: 22 sync_txid, authenticated push/pull çağırır, anon çağıramaz; push

# Faz 2 — Senkron K4b (tablet altyapısı) — 2026-11-30

Contract: `contracts/SENKRON_TABLET_CONTRACT.md`. **DEVREDİLDİ (2026-11-30).** Yalnız `mobile/`, ekran yok, anahtar arkasında. Dev uzak projeye bağlanmaz, push etmez, emülatöre release kurmaz.

- [x] K4b-1 v26 + `applyRowOps` işaretleri + `applyPulledRows` + `loadOrderIdIndex` + testler 1, 2, 6 (yerel), commit
- [x] K4b-2 `src/remote/sync/mapping.ts` + testler 3, 4, commit
- [x] K4b-3 `engine.ts` + `syncCache` + `syncStore` + tetikleyiciler + ilk eşitleme + `canRestoreBackup` + testler 5–10, commit
- [x] PM: tsc temiz, jest 2477/2477; anahtar kapalı release (bundle'da proje adresi yok) mevcut v25 verisi üstüne kuruldu (2026-11-30, Perde_Tablet): veri yerinde, yeni oda yazıldı ve yeniden başlatmada duruyor; push. K4c'ye devredilen bakılacaklar: açık ölçü ekranında arka plan reload, gerçek Postgres zaman damgası biçimi, ret 'Tamam' sonrası satırın sunucu hâline dönmemesi

# Faz 2 — Senkron K4b2 (tablet yapısı bulutla bire bir) — 2026-11-30

Contract: `contracts/SENKRON_TABLET_YAPI_CONTRACT.md`. **DEVREDİLDİ (2026-11-30).** Yalnız `mobile/`, ekran/domain değişmez. Dev uzak projeye bağlanmaz, push etmez, emülatöre release kurmaz.

- [x] K4b2-1 yerel v27 migration (6 fiyat tablosu + order_id + taşıma) + `migrationV27.test.ts`, commit
- [x] K4b2-2 `rows.ts` / `diff.ts` / `loadAll.ts` / `applyRowOps` / `syncState` + testler 2–4, 6, commit
- [x] K4b2-3 `mapping.ts` sadeleşmesi + `loadOrderIdIndex` kaldırma + testler 5, 7, commit
- [x] PM: tsc temiz, jest 2516/2516; pilot yedeği KOPYASINDA v25→v27 provası (2026-11-30): sayımlar, fiyat toplamları ve satır satır fiyatlar eşit, 6 fiyat tablosu ana satır sayısında, order_id boşluk 0, FK/integrity temiz, kopya silindi; emülatörde anahtar kapalı release v26 verisi üstüne: açılış hatasız, katalog fiyatı (650 TL + tarih) ve #20 Sipariş Özeti önce/sonra aynı; push. Not: adb ile kapora alanına değer girilemedi (uygulama tuş takımı), fiyatlı sipariş kıyası gerçek veri provasıyla yapıldı

# Faz 2 — Senkron K4c (gösterge, ilk yükleme, prova) — 2026-11-30

Contract: `contracts/SENKRON_EKRAN_CONTRACT.md`. **DEVREDİLDİ (2026-11-30).** `mobile/` + tek admin SQL dosyası. Anahtar arkasında. Dev uzak projeye bağlanmaz, push etmez, emülatöre release kurmaz.

- [x] K4c-1 `syncMode`, rail Senkron satırı + `syncRailLine`, `SyncReminderBar`, testler 1–3, commit
- [x] K4c-2 Senkron paneli + `rejectionText` + Tamam'da tam çekme + ilk yükleme onayı/ilerleme + çalışan metni, testler 4–8, commit
- [x] K4c-3 `supabase/admin/delete_company_data.sql`, commit
- [x] PM: uçtan uca prova (2026-11-30, Perde_Tablet, pilot yedeği → sahibinin deneme firması): tsc temiz, jest 2549/2549; 1 rail 'Veriler henüz gönderilmedi' + Buluta Gönder bandı, Geri Yükle gizli ✓; 2 onay '17 müşteri ve 18 sipariş', ilk yükleme ~10–12 sn, 'Gönderildi · 18:58' ✓; 3 SQL sayımı 20/20 bire bir, silinmiş 0, firma adı tabletten, sayaç 42 ✓; 4 #41 tutarları bulutta doğru (bölen 1.265455, 2×2400/2,9 mt, ödeme 11.000) ✓; 5 tedarik durumu değişikliği 5 sn sonra gitti ✓; 6 uçak modunda 'İnternet yok · 1 sipariş bekliyor', bağlanınca gitti ✓; 9 delete_company_data.sql: 22 tablo 0 ✓; push. 7 (ret) ilk çalışan turuna (sahibi onayı). 8 (açık ölçü ekranında arka plan çekme) denenmedi — tek cihazda dışarıdan değişiklik üretmek gerekiyor, K4 sonrası açık. Bulgular (küçük): değişiklikten sonraki 5 sn'de rail eski 'Gönderildi' yazısını gösteriyor (sayaç yalnız tur başı/sonu); rail alt satırı uzun metinde iki satıra kırılıyor; kırmızı ret satırının okunabilirliği ret olmadığı için görülmedi.

# Faz 2 — Senkron K5 (sürüm kapısı, güncelleme bandı, K4c açıkları, kod 19) — 2026-12-04

Contract: `contracts/SENKRON_SURUM_CONTRACT.md`. **DEVREDİLDİ (2026-12-04).** `mobile/` + tek migration. Dev uzak projeye bağlanmaz, push etmez, emülatöre release kurmaz.

- [x] K5-1 Sunucu: `20261204000000_sync_client_gate.sql` + SQL testleri, commit
- [x] K5-2 Tablet sürüm kapısı (transport, errors, motor/store, rail, panel) + testler 2–5, commit
- [x] K5-3 Güncelleme modülü (Kankaverse'ten), `appUpdateStore`, `AppUpdateBanner` + testler 6–7, commit
- [x] K5-4 K4c açıkları (anında `refreshPending`, rail tek satır kısa metin, açık ölçü ekranında çekme testi) + test 8, commit
- [x] K5-5 Kod 19: `withOptionalFeatures` plugin, 1.0.18 / 19 + test 9, commit
- [ ] PM: §8 doğrulaması — **kısmen (2026-12-04):** tsc temiz, jest 2587/2587; migration uzağa ✓; 1.0.18 (kod 19) Perde_Tablet'te 1.0.17 üstüne, veri yerinde ✓; merged manifest'te üç `uses-feature required=false` ✓; (a) kayıtta rail hemen 'Değişiklik bekliyor', 5 sn sonra 'Gönderildi', tek satır ✓; (c) kapı 28: bant 'güncelleme hazırlanıyor', rail kırmızı, panel metni + Şimdi Gönder pasif, yeni müşteri yerelde bekledi; kapı 27 + öne getir → buluta gitti ✓; test verisi delete_company_data.sql ile silindi (hepsi 0) ✓; push. **Açık:** (d) açık ölçü ekranında çekme emülatörde denenmedi (bulutta sipariş yok; jest kapsıyor, perdeci ilk yüklemesinden sonra); (e) anahtar kapalı derleme; Play bandı Dahili uygulama paylaşımıyla (sahibi). Not: K5 öncesi WebView'ın Play güncellemesi uygulamayı bir kez kapattı (sistem, bizim hata değil).

# Faz 2 — Kimlik K6 (Çıkış Yap) — 2026-12-04
Contract: `contracts/CIKIS_CONTRACT.md`. 1.0.18 / kod 19'a girer (AAB yeniden derlenir).
- [x] K6-1 Saf çıkış işlemi (tablo silme + meta, KV temizliği, authStore `signOut`, engeller) + testler 1–7, commit
- [x] K6-2 Hesap kartında Çıkış Yap, onay, engel/hata metinleri + test 8, commit
- [x] PM: §5 doğrulaması (2026-12-04): tsc temiz, jest 2597/2597; release APK Perde_Tablet'te: (a) uçak modunda kayıt → Çıkış Yap engel B ('Tamam' düğmesi, K6-2b), internet açılınca gönderildi → onay → giriş ekranı ✓; (b) giriş ekranı görüntüsü sahibine ✓; (c) aynı hesapla giriş → müşteri, firma adı, logo buluttan indi; bulutta silme yok (deleted=false) ✓; (d) force-stop → aç: giriş ekranında ✓. Ek düzeltme K6-1b: tur sürerken çıkış engellenir. Bilinen sınır: yönetici bulut verisini elle silerse tablet bilemez (yalnız test ortamında olur). AAB 1.0.18/19 yeniden derlendi.

# Faz 2 Aşama 2 — Web S1 (ortak kod `shared/`) — 2026-12-09
Contract: `contracts/WEB_S1_ORTAK_KOD_CONTRACT.md`. **DEVREDİLDİ (2026-12-09).** Davranış değişmez; dev push etmez.
- [x] S1a `newId` enjeksiyonu (`configureIdGenerator`, tablet girişi, jest.setup) + testler, commit
- [x] S1b `buildState` ayırma + eşdeğerlik testi, commit
- [x] S1c `shared/`'a git mv + `@shared` alias'ları (tablet tsconfig/Metro/Jest, panel tsconfig/Vite/lint) + koruma testi, §4 doğrulaması, commit
- [x] PM: §7 doğrulaması (diff, release APK yükseltme testi, panel build) — **2026-12-09/17:** tsc temiz, jest 2624/2624, panel build + lint temiz; release APK (1.0.19, kod 20) Perde_Tablet'te: yeni kayıt, ölçü, force-stop, kilit, İmalat Föyü PDF, senkron gönderme ✓ (12-09). Çekme testi (12-17): emülatör 30 Kasım durumuna dönmüştü, S1 APK yeniden kuruldu, uygulama verisi silindi (sahibi onayı) → sahibinin hesabıyla giriş → S1 Test müşterisi (05551112233, Kayseri), sipariş #1 09.12.2026 Tamamlandı, ölçü D30·C120·D30=(180) 250/250, TÜL 180×250, özet (kumaş seçilmedi, Sipariş edilmedi, 0 TL, teslim boş) ve İmalat Föyü önizlemesi buluttan birebir indi ✓; logcat'te çökme yok. 12-11'deki "uygulama kendi kapandı" gözleminin kaydı kayboldu (soğuk açılış), bugün tekrarlanmadı.

# Faz 2 Aşama 2 — Web S2 (bulut verisi + müşteri listeleri, salt okunur) — 2026-12-17

Contract: `contracts/WEB_S2_LISTELER_CONTRACT.md`

- [x] S2a `shared/sync/pulledState.ts` (`stateFromPull`) + `schemaVersion.ts` + tablette testler (eşdeğerlik, silinmiş, sıralama, ayarsız, sürüm eşitliği), commit
- [x] S2b panel veri katmanı: `api.companyData.pull`, SY426 eşlemesi, mock verisi, `useCompanyData`, çıkışta temizlik, commit
- [x] S2c menü "Kayıtlar" + rotalar + Müşteriler / müşteri detayı / Arşiv ekranları, §4 doğrulaması, commit
- [x] PM: §7 doğrulaması (diff, canlı veriyle karşılaştırma, hesap değişimi, 360 px), push — **2026-12-17:** diff denetimi (mantık hep `shared/`, Supabase yalnız `api.ts`), tsc temiz, jest 2631/2631, panel build+lint temiz; yerel panel gerçek Supabase, sahibinin hesabı: S1 Test kartı/detayı tabletle birebir (05551112233, Kayseri, #1 · 09.12.2026 · 1 · Tül · 1 pencere · Tamamlandı), arama "5551112"/"tül"/"zzz", Bu ay, Arşiv (boş), Ara `tel:` + Konum Google Haritalar (S2d `d22e9ff`) ✓; 375 px: liste, arama tablosu, detay taşmasız ✓; çıkış → Demo hesabı: yalnız kendi örnek müşterisi, S1 Test yok ✓.

# Faz 2 Aşama 2 — Web S3 (sipariş detayı, salt okunur) — 2026-12-17

Contract: `contracts/WEB_S3_SIPARIS_DETAYI_CONTRACT.md`

- [x] S3a `windowSketch` export + eşdeğerlik testi, commit
- [x] S3b `/orders/:id` rota, sipariş satırı bağlantıları, sayfa başı, Ölçü sekmesi, Barlow Semi Condensed, commit
- [x] S3c Özet sekmesi, mock verisi tamamlanır, §3 doğrulaması, commit
- [x] PM: §6 doğrulaması (12-17: diff temiz, jest 2633, build+lint; canlıda Demo #1: Salon 40·180·40=260, 260/260, tül + sağ fon; Tül 6,70 mt×250=1.675, Sağ Fon 2,70 mt×420=1.134, toplam 2.809 TL tabletle aynı; ?tab=summary yenilemede korunur; 500 px'te taşma yok, tablo kutu içinde kayar; sahibi tabletle karşılaştırıp onayladı. S1 Test ayrıca açılmadı), push

# Faz 2 Aşama 2 — Web S4 (belgeler: görüntüle + yazdır) — 2026-12-17

Contract: `contracts/WEB_S4_BELGELER_CONTRACT.md`

- [x] S4a belge sayfası (`/orders/:id/documents/:kind`, iframe önizleme, yazı tipi, Yazdır), Teklif + Föy, commit
- [x] S4b sipariş sayfasında düğmeler ve koşulları, Sözleşme, mock imzalı sözleşme, §3 doğrulaması, commit
- [x] PM: §6 doğrulaması (12-17: diff temiz, belge HTML yalnız shared render; jest 2633, build+lint; canlıda Demo #1 kilitsiz → not, doğrudan adres → "hazırlanamıyor"; S1 Test #1: Teklif + Föy tabletle aynı (30·120·30, tül 180×250, 0 TL; föyde TL yok), sözleşme pasif "İmza bekleniyor"; sandbox betiksiz, Barlow yüklü; Yazdır → PDF adı ve sayfa sahibi tarafından onaylandı. İmzalı sözleşme canlıda yok, mock'ta dev gördü; 500 px bakılmadı, kutu overflow-x:auto), push

# Faz 2 Aşama 2 dilim 2 — Web D1 (düzenleme tutuşu) — 2026-12-17

Contract: `contracts/WEB_D1_DUZENLEME_TUTUSU_CONTRACT.md`

- [x] D1a migration `order_edit_holds` + RPC'ler + `sync_push` ekleri + pgTAP, commit
- [x] D1b tablet: istemci kimliği, claim/release, salt okunur geçiş + şerit, "Düzenlemeye Aç", `client_id`, `edit_held`, commit
- [x] D1c panel: tutuş görünümü, Devral, Bırak, tazeleme, commit
- [x] PM: §7 doğrulaması (diff, uzak migration + RLS, emülatör + panel uçtan uca 6 adım), push, AAB — **2026-12-17:** diff denetimi (sync_push değişikliği yalnız client_id + edit_held + kilit/silmede tutuş silme), tsc temiz, jest 2671/2671, panel build+lint temiz, pgTAP 768/768 (dev); migration `20261217000000` uzakta, RLS açık + 1 politika, authenticated insert/delete yok, anon select yok, RPC'ler security definer + boş search_path ✓. Release APK Perde_Tablet + yerel panel gerçek Supabase, sahibinin hesabı, S1 Test #1: (1) tablette Düzenlemek için aç → panelde "Sahada: … · Tablet" ✓ (2) panel Devral → tablet öne gelince "Düzenleniyor: … · Panel" şeridi + salt okunur ✓ (3) uçak modunda Cam 120→121, panel devraldıktan sonra bağlan → bulut 180'de kaldı, tablette "1 gönderilemedi" + "Bu siparişi … düzenliyor; değişiklikleriniz gönderilmedi.", Tamam sonrası tablet 120'ye döndü ✓ (4) panel Bırak → tablette Yenile düzenlemeyi açtı ✓ (6) force-stop → aç: şerit yok, düzenlenebilir, bulutta tutuş tablet / expires_at null ✓ (5) Siparişi Kilitle → bulutta tutuş 0 satır, panel tutuş satırı yok, "Sipariş tamamlandı · 17.12.2026" ✓. AAB 1.0.20 / kod 21.

# Faz 2 Aşama 2 — Web çizim zemini + panel sayfa genişliği — 2026-12-18

Contract: `contracts/archive/WEB_CIZIM_ZEMINI_CONTRACT.md`

- [x] Çizim kapsayıcısı beyaz kâğıt zemini (dark temada da), çizim genişliği, commit
- [x] Sayfa genişliği tek kaynaktan `max-w-7xl`, bütün modüller + ana sayfa, formlar okunur genişlikte, §3 doğrulaması, commit
- [x] PM: §4 doğrulaması (canlı veri, iki tema, bütün sayfalar 1440/500 px), push — **2026-12-18:** diff denetimi (genişlik tek yerde `DashboardLayout.vue`, 14 sayfanın sınırı kalktı, formlar Hesabım 3xl / paket ödeme 2xl / yönetici ayarları sekmeleri 4xl; `shared/`/`mobile/`/`supabase/` boş), panel build + lint temiz. Yerel panel gerçek Supabase, sahibinin hesabı: 1440 px'te ana sayfa, Müşteriler, Arşiv, Paketler, Ödemeler içerik 1152 px, eşit (kenar çubuğu + boşlukla 7xl sınırına varılmıyor, zıplama yok), Hesabım 768 px; 500 px'te hepsinde scrollWidth = 500 ✓. Yönetici sayfaları bu hesapta ana sayfaya yönlendi, ölçülmedi. Çizim zemini ve sipariş sayfası iki temada sahibi tarafından kontrol edildi, onaylandı.

# Faz 2 Aşama 2 dilim 2 — Web D2 (panelden formlar) — 2026-12-18

Contract: `contracts/archive/WEB_D2_FORMLAR_CONTRACT.md`

- [x] D2a sunucu: `client_id` kapısı + numara çakışması migration + pgTAP, commit
- [x] D2b ortak kod (`newOrder`, müşteri kuralları, push yükü) + tablet testleri (numara dahil), commit
- [x] D2c panel veri katmanı + müşteri ekle/düzenle, commit
- [x] D2d panel sipariş aç + başlık (teslim, not) + Düzenlemek için aç, mock'ta uçtan uca, commit
- [x] D2e (PM ekledi, sahibi onayı 12-18): `sync_push` var olan satırı yalnız gelen sütunlarla günceller (UPDATE yolu + firma koşulu, aynı migration dosyasında) + panel yalnız değişen sütunları gönderir (`buildPartialRow`); pgTAP 797, jest 2697 (fefa141, 098c1e8, 294f8a9)
- [x] PM: §7 doğrulaması (tablet 1.0.20 kontrolü, uzak migration, canlı uçtan uca, numara çakışması), push — **2026-12-18:** sahibi 1.0.20 teyidini beklemeden onayladı (1.0.19 ise yalnız Güncelle bandı, veri kaybı yok). Migration `20261218000000_web_d2.sql` uzağa: dry-run yalnız bu dosya; sync_push/reserve_order_numbers secdef + boş search_path, anon yok, authenticated var ✓. Panel build+lint, jest 2697, pgTAP 797 (dev, yerel). HEAD'den release APK (1.0.20 kod 21, proje ref bundle'da) Perde_Tablet'e üstüne kuruldu, senkron Gönderildi. Yerel panel gerçek Supabase, sahibinin hesabı: (1) panel Yeni Müşteri "D2 Test" → tablette görünür ✓ (2) panel Yeni Sipariş #2 (sayaçtan) → tablette #2 ✓ (3) panel başlık: Düzenle'de "Düzenleniyor: siz · Panel", teslim 28.12.2026 + not "Panelden not" Kaydet → tutuş bırakıldı, tablet Sipariş Özeti'nde ikisi de ✓ (4) tablette #2 açık → panelde "Sahada: … · Tablet", Düzenle pasif ✓ (5) tablette Siparişi Kilitle → panelde Tamamlandı + "Düzenlemek için aç" → onay (imzasız iki düğme) → Taslak, not/teslim korundu (kısmi yazım), tablette kilit kalktı ✓ (6) numara çakışması: emülatör internetsiz #3 açtı, panel aynı müşteriye #3 açtı, bağlanınca tablettekisi #4 oldu, panelinki #3 kaldı, tablette #4 görünür ✓ (7) panelde adres düzenle → ad/telefon aynen, tablette yeni adres ✓. Denenmedi: gerçek 1.0.19 APK ile SY426 (elde 1.0.19 yok; pgTAP kapsıyor), tabletten müşteri düzenleme → panel (S2'de doğrulanmış yol). Test verisi "D2 Test" (#2–#4) bulutta duruyor.

# Faz 2 Aşama 2 dilim 2 — Web D3 (panelde para) — 2026-12-18

Contract: `contracts/archive/WEB_D3_PARA_CONTRACT.md`

- [x] D3a shared çekirdek (para dönüşüm + kilit korumaları) + tablet bağlantısı + testler, commit
- [x] D3b panel: iskonto, kapora, ödemeler, commit
- [x] D3c panel: aksesuar kalemleri + ürün durumu, mock'ta uçtan uca, commit
- [x] D3d düzeltme: kilitli siparişte panel para penceresi tutuş almadan yazar (sunucu tamamlanmış siparişe tutuş vermez; PM canlıda buldu 12-18), mock claim sunucu gibi, commit (b96d195)
- [x] D3e düzeltme: kilitli siparişte gerçek tıklamayla pencere açılıp kapanıyordu (DismissableLayer focus-outside); `useSheetOpenGuard`, OrderEditSheet + CustomerFormSheet (f076455)
- [x] PM: §6 doğrulaması (canlı, tablet regresyonu release APK), push — **2026-12-18:** jest 2713, tsc temiz, panel build+lint temiz (PM yeniden koştu). HEAD'den release APK (D3a tablet kodu bundle'da) emülatöre kuruldu. Canlı (sahibinin hesabı, D2 Test): panelde kalem "Rustik Halka" 4 × 250,50 = 1.002, durum İmalatta, iskonto bölen 1,2, kapora 300 nakit, ödeme 200,25 havale → tablette hepsi aynı, Genel Toplam 835, Kalan 334,75 ✓; tablette 100 TL kart ödemesi → panelde, Kalan 234,75 ✓; tablette kilitle → panelde iskonto pasif, Kalem Ekle yok, ödeme/kapora/durum açık ✓ (tablet regresyonu: tablette ödeme, durum, kilit). **Bulunan hata:** kilitli siparişte panel claim alamıyor → "başkası düzenliyor" (D3d), sonra gerçek tıklamada pencere kapanıyor (D3e); ikisi de düzeltildi. D3e sonrası gerçek tıklamayla kilitli #2: ödeme sil (tombstone), kapora 300→350 (yöntem korundu, kısmi yazım), durum Mağazada ✓; kilitsiz #3: Ödeme Ekle'de "Düzenleniyor: siz · Panel", Kaydet'te bırakıldı, Kalan −50 (negatif engellenmez, tabletle aynı) ✓. Bulutta order_prices/order_payments/order_items doğrulandı. Denenmedi: D3d/D3e sonrası tablete iniş (emülatör bellek baskısıyla kapandı; tablet kodu D3d/e'de değişmedi, silinmiş satır inişi önceki turlarda doğrulanmış yol). Test verisi D2 Test #2/#3 bulutta.

# Faz 2 Aşama 2 dilim 2 — Web D8 (panelde Katalog) — 2026-12-20

Contract: `contracts/archive/WEB_D8_KATALOG_CONTRACT.md`

- [x] D8a shared: katalog yazım kuralları saf fonksiyonlara (ekle/düzenle/arşiv, ayrımlı sonuç) + testler, tablet `catalogStore` onları kullanır, commit
- [x] D8b panel: `/catalog` rotası + menü, sekmeler/arama/marka/tablo, form (mükerrer uyarısı), Kaldır = arşiv, salt okunur kapısı, satır çevirme testi, mock'ta uçtan uca, commit
- [x] PM: §7 doğrulaması (canlı DB okuması, tablete iniş), push — **2026-12-20:** panel ekle/fiyat/kaldır DB'de doğru; tablet (release APK HEAD) paneldeki kaydı gördü, kaldırılanı düşürdü, kendi eklediği kayıt DB ve panelde göründü. Ayrıntı contract durumunda.

# Faz 2 Aşama 2 dilim 2 — Web D9 (panelde kayıt işlemleri) — 2026-12-20

Contract: `contracts/WEB_D9_KAYIT_ISLEMLERI_CONTRACT.md`

- [x] D9a shared: arşiv/arşivden çıkar planları + sipariş/müşteri silme satırları + testler, tablet store'ları onları kullanır, commit
- [x] D9b panel: müşteri detayı + Arşiv sayfasında Arşivle / Arşivden Çıkar / Sil, onaylar, tutuş denetimi, iki adımlı müşteri yazımı, mock reddi, commit
- [x] PM: §7 doğrulaması (canlı DB, tablet iki yön + regresyon), push

# Web D9c (düğme düzeni + liste kart menüsü) — 2026-12-20

Contract: `contracts/WEB_D9C_DUGME_DUZENI_CONTRACT.md`

- [x] D9c panel: müşteri detayında [Ara][Konum] · [Düzenle][Arşivle][Sil], Müşteriler kartlarında ⋮ Arşivle/Sil, commit
- [x] PM: canlı doğrulama, push

# Web D7f (ölçü ekranı her temada açık) — 2026-12-20

Contract: `contracts/WEB_D7F_OLCU_EKRANI_ACIK_TEMA_CONTRACT.md`

- [x] D7f panel: dark varyantı açık adaya girmez, tüm ölçü ekranı + açtığı katmanlar açık, kısayol düğmesi ikonu, commit
- [x] PM: canlı doğrulama (karanlık tema), push

# D7g (tuvalde en üstteki perde doğrudan, panel + tablet) — 2026-12-20

Contract: `contracts/D7G_PERDE_MENUSU_DOGRUDAN_CONTRACT.md`

- [x] D7g dev: adım mantığı shared, liste adımı kalkar, "Diğer perde:" çipleri (tablet + panel), testler, commit
- [ ] PM: canlı panel + emülatör release APK, push (AAB yok, perdeci revizeleriyle çıkar)

# Teslim Revize AY (katalog farkı · çizim sırası · çıta rengi) — 2026-12-22

Contract: `contracts/TESLIM_REVIZE_AY_CONTRACT.md`

- [x] AY1 dev: `catalogDrift` + "Katalogda değişti · Güncelle" satırı (tablet + panel), testler, commit
- [x] AY1b dev: katlı katalog adımında da fark satırı, commit
- [x] AY2 dev: çizim sırası mekanik → tül → güneşlik → fon (`layerDrawList`), dokunma önceliği korunur (panel sıralama yardımcısı), testler, commit
- [x] AY3 dev: stor Çıta Rengi (7 seçenek + Diğer metni), özet/belge metni, testler, commit
- [x] PM: emülatör release APK + panel (yerel, canlı veri) doğrulaması, push (AAB perdeci revizeleriyle) — 2026-12-22, AZ ile birlikte
- [x] AY2b dev: güneşlik en arkaya (duvar kağıdı → güneşlik → mekanik → tül → fon), testler, commit

# Teslim Revize AZ (Rustik belirgin) — 2026-12-22

Contract: `contracts/TESLIM_REVIZE_AZ_CONTRACT.md`

- [x] AZ dev: koyu çubuk + halkalı başlık + "RUSTİK <cm>" etiketi, kat aralığı, dokunma, PDF + panel, testler, commit
- [x] AZ2 dev: Rustik etiketi sola hizalı (mekanik etiketine binmesin), testler, commit
- [x] AZ3 dev: mekanik etiketi Rustik bandının altına (tek yardımcı, tablet + panel + PDF) + PDF'te ölçüsüz etiket, testler, commit
- [x] PM: AY + AZ birlikte emülatör release APK + panel + PDF doğrulaması, push — 2026-12-22: tablet (çizim sırası, dokunma, çıta rengi, katlı adımda fark satırı, Rustik, mekanik etiket bant altında), panel (çizim, dokunma, çıta rengi, fark satırı), imalat föyü (ölçüsüz etiket, çakışma yok); tsc temiz, jest 2952/2952

# Teslim Revize BA (panel salt okunur çizim: ölçülü etiket + büyük çizim) — 2026-12-22

Contract: `contracts/TESLIM_REVIZE_BA_CONTRACT.md`

- [x] BA dev: `windowSketchSvg` `measureLabels` seçeneği (PDF değişmez), panel `WindowSketchView` ölçülü + kutuyu kaplayan çizim, testler, commit
- [x] PM: panel (yerel, canlı veri) doğrulaması + PDF değişmedi kontrolü, push — 2026-12-22: D7g #8 ölçü sekmesi ölçülü etiketler (JALUZİ · 200 × 100, RUSTİK 260/240), çakışma yok, kutu tam genişlik, koyu temada kâğıt beyaz; PDF snapshot dokunulmadı; jest 2957/2957

# Teslim Revize BB (Marka 1: marka tablosu, veri katmanı) — 2026-12-22

Contract: `contracts/TESLIM_REVIZE_BB_CONTRACT.md`

- [x] BB dev: `brandKey` (TS + SQL), bulut `brands` + `fabrics.brand_id` + tetik + taşıma + senkron + silme listeleri, eski istemci doğrulaması (§3), tablet migration + eşleme + yedek, testler, commit
- [x] BB2 dev: sürüm yükseltmesinde bir kez tam çekiş (`cursorSchema`), testler, commit
- [x] PM: uzakta yedek + migration, uzak sayımlar, emülatör release APK (çekiş, yeni kayıt), panel kaydı, eski APK senkronu, push. 2026-12-22: canlıda geri alınan deneme geçti; gece yedeği elle (başarılı) → `db push`; uzakta perdeci 31 marka / 144 kayıt bağlı, metin uyuşmazlığı 0. Eski APK (şema 27) senkron hatasız, "d-8" → D8 bağlandı ve tablete "D8" indi. Panel kaydı "Panel BB" yeni marka açtı. BB2 bulgusu: BB sürümü senkron sonrası yerelde brands 0 (DB dökümü); BB2 ile ilk turda 4 marka indi, bütün kayıtlar bağlı; tabletten "TabletBB" eklendi → uzakta yeni marka, geri indi, sync_pending 0. Doğrulama geçici debuggable release ile, build.gradle geri alındı.

# Teslim Revize BC (Marka 2: marka ekranları) — 2026-12-22

Contract: `contracts/TESLIM_REVIZE_BC_CONTRACT.md`

- [x] BC dev: `brand.ts` kuralları (zaten var / benzer / gruplar / birleştirme planı), tablet + panel marka combo + yeni marka, model önerisi, Markaları Birleştir (tablet + panel), panel marka bilgileri, testler, commit
- [x] PM: tablet release APK (combo, benzer uyarısı, model önerisi, birleştirme + ikiz arşiv, yeniden açılış), panel (birleştirme, marka bilgileri, ad değişimi), uzak kontroller, eski APK senkronu, push. 2026-12-22 (test firması): "tablet-bb" → "zaten var: TabletBB", yeni marka satırı yok; "TabletBX" → benzer uyarısı + yeni marka; model çipi "YeniModel"; tablette TabletBX→TabletBB birleştirme: uzakta TabletBX deleted, yeni ikiz arşivde, eski canlı, force-stop sonrası aynı. Panel: e-posta @ denetimi, Panel BB→Panel BB2 + tedarikçi alanları uzakta, kayıt metni de değişti; elle birleştirme D8 Test→D8 uzakta doğru; tablet hepsini çekti (DB dökümü, sync_pending 0). Küçük notlar: önizleme sayısı kalan markanın kendi kayıtlarını da sayıyor ("2 kayıt taşınacak", 1 olmalı); seçimden sonra "zaten var" yazısı kalıyor.

# Teslim Revize BD (marka ekranları küçük düzeltme) — 2026-12-22

Contract: `contracts/TESLIM_REVIZE_BD_CONTRACT.md`

- [x] BD dev: önizleme sayısı yalnız katılanlar, seçimden sonra "zaten var" yazısı yok (tablet + panel), testler, commit
- [x] PM: emülatör + panel kontrol, push. 2026-12-22: tam ad "TabletBB" → yazı yok, "tablet-bb" → "zaten var" (tablet + panel); birleştirme önizlemesi Panel BB2(1)+TabletBB(2): kalan TabletBB → "1 kayıt", kalan Panel BB2 → "2 kayıt" (birleştirilmedi).

# Teslim Revize BE (Müşteri durumu + İptal) — 2026-12-22

Contract: `contracts/TESLIM_REVIZE_BE_CONTRACT.md`

- [x] BE dev: `orders.cancelled_at` (bulut + tablet + eşleme + yedek), rozet/açık/salt okunur, İptal Et / Geri Al (tablet + panel), toplamlardan dışlama, müşteri kartı + durum çipleri (tablet + panel), testler, commit
- [x] BE2 dev: panel tüm sipariş yazmaları iptalde tek kapıdan red (Düzenle teslim/not yazıyordu), doğru açıklama metni, tablet Özet'te iptalde ürün durumu + Tümünü Sipariş Verildi pasif
- [x] PM: canlıda geri alınan deneme, yedek, migration, emülatör release APK (iptal/geri al, kilitli iptal, kart/çipler, yeniden açılış), panel, eski APK senkronu, push

# Teslim Revize BF (panel: Markalar sol menüde, Katalog'un üstünde) — 2026-12-22

Contract: `contracts/TESLIM_REVIZE_BF_CONTRACT.md`

- [x] BF dev: katalogdan sekme kalkar, `/brands` sayfası, Birleştir oraya, sol menüde Katalog'un üstünde Markalar satırı, build + lint, commit
- [x] BF2 dev: Markalar sayfasında Yeni Marka (aynı ad reddi, benzerlik uyarısı)
- [x] BF3 dev: Markalar tablosunda ⋮ menüsü (Düzenle · Sil; Sil yalnız boş markada)
- [x] PM: panel kontrol, push

# Teslim Revize BH (Sipariş Föyü + imalat föyünde müşteri bilgisi kalkar) — 2026-12-22

Contract: `contracts/TESLIM_REVIZE_BH_CONTRACT.md`

- [x] BH dev: Sipariş Geç (yalnız kilitli) → marka seçimi → föy önizleme (tedarikçi, firma, Sipariş #N, müşteri/fiyat/çizim yok) → Paylaş → "Gönderdiniz mi?" → ordered; imalat föyünde müşteri bloğu + dosya adı sipariş no; testler, commit
- [x] PM: emülatör release APK kabul 1–6, panel imalat föyü, push

# Teslim Revize BH2 — Sipariş Föyü panelde (2026-12-22)

Contract: `contracts/archive/TESLIM_REVIZE_BH2_CONTRACT.md`

- [x] BH2 dev: panelde Sipariş Geç (kilitli) → marka seçimi → föy önizleme (anahtar) → Yazdır/PDF → "Gönderdiniz mi?" → ordered (`quick` yolu) → Özet'e dönüş; build + lint, commit
- [x] PM: panel kabul 1–5, tablet senkronu, push

# Teslim Revize BH3 — Panel belgeleri: A4 önizleme + Gönder (2026-12-22)

Contract: `contracts/archive/TESLIM_REVIZE_BH3_CONTRACT.md`

- [x] BH3 dev: dört belgede A4 kâğıt önizlemesi (print'te çift boşluk yok) + Yazdır · Gönder (WhatsApp / e-posta, alıcı belgeye göre) + föyde Gönder sonrası "Gönderdiniz mi?"; build + lint, commit
- [x] PM: panel kabul 1–5, push

# Teslim Revize BI — Müşteri siparişinin adı "İş" (2026-12-22)

Contract: `contracts/archive/TESLIM_REVIZE_BI_CONTRACT.md`

- [x] BI dev: tablet + panel + shared kullanıcı metinlerinde müşteri siparişi → İş (tedarikçi tarafı, teklif ve sözleşme aynen; imalat föyü İş #N); değişen metin tablosu, commit
- [x] PM: emülatör release APK + panel kabul 1–4, push

# Teslim Revize BJ — İmalat föyü: çizim üstte, tablo altta (2026-12-22)

Contract: `contracts/archive/TESLIM_REVIZE_BJ_CONTRACT.md`

- [x] BJ dev: imalat föyünde win-stack (çizim üstte, tam genişlik tablo), cols-prod dengesi, üst "İŞ" etiketi tekrarı, İŞ NOTU / İŞE DAHİL DEĞİL; testler, commit
- [x] PM: emülatör release APK + panel kabul 1–3, push

# Teslim Revize BK — Renk kaydı: son kullanılan renkler (2026-12-22)

Contract: `contracts/archive/TESLIM_REVIZE_BK_CONTRACT.md`

- [x] BK dev: shared `recentColors` (işlerdeki hex renkler, en yeni üstte, 10) + tablet ColorPickerModal "Son kullanılanlar" (dokun = seç ve kapat) + panel renk alanları yanında aynı liste; testler, commit
- [x] PM: emülatör release APK + panel kabul 1–4, push

# Teslim Revize BL — Tablet rapor ekranı (2026-12-22)

Contract: `contracts/archive/TESLIM_REVIZE_BL_CONTRACT.md`

- [x] BL dev: shared `buildReport` (ciro, alınan para, bekleyen tahsilat, açık işler, en çok satan türler) + testler; tablet menüde Rapor ekranı (aralık çipleri, kartlar, tablo); commit
- [x] PM: emülatör release APK kabul 1–4, push

# Teslim Revize BM — Katlama perde (2026-12-23)

Contract: `contracts/archive/TESLIM_REVIZE_BM_CONTRACT.md`

- [x] BM-1 dev: `katlama` türü shared (tip, seçenek, fiyat, satır eşlemesi) + yerel migration v30 + testler, commit
- [x] BM-2 dev: katlama çizimi (`DrawOp` opaklığı, Skia + SVG) + testler, commit
- [x] BM-3 dev: bulut kısıtları migration'ı + pgTAP + panel (Ürün Ekle'de gizli), commit
- [x] BM-4 dev: Ürün Ekle Mekanik grubu 4+3 iki satır, commit
- [x] PM: uzak migration, emülatör release APK + panel kabul 1–8, push

### Teslim Revize BN — Gerçekçi perde çizimleri (`contracts/TESLIM_REVIZE_BN_CONTRACT.md`)

- [x] BN-1: gradyan/çokgen işlemleri + 7 mekanik zemin
- [x] BN-2: kumaş zeminleri (tül, güneşlik, kapalı fon) + okunurluk
- [x] BN-3: PDF cam kutusu kalkar, duvar gri
- [x] BN-4: vida ve slim işareti koyu kalır
- [x] PM kabul: §9 madde 1–6, sahibi çizimleri emülatör + panelde onayladı, push `37df54c` (2026-12-23)
- [x] Hız: aynı pencerede (9 ürün) eski/yeni 3'er tur; %50 17/17 ms, %90 21–23/21–23 ms, fark yok
- [ ] Bakılmadı: dahil olmayan ürünün soluk görünümü, tuvalde dokunma/seçim, 36 pencereli siparişte hız

### Web Bildirim N1: sunucu üretir, panelde zil (`contracts/WEB_BILDIRIM_N1_CONTRACT.md`)

- [x] N1-1 dev: `notifications` tablosu, üretici, pg_cron, RPC, pgTAP, commit
- [x] N1-2 dev: panel zil + liste + ayar metni, commit
- [x] PM: uzak migration (sahibi onayıyla), §5 kabul, push

### Tablet Canlı B2 + N3: tablet kendiliğinden yenilenir, tablette zil (`contracts/TABLET_CANLI_B2_CONTRACT.md`)

- [x] B2-1 dev: canlı bağlantı, tetikleyici, tutuş sırası, açık ekran korunması, commit
- [x] B2-2 dev: bildirim store + zil + liste, commit
- [x] B2-3, B2-4, B2-5 dev: öne geliş sırası, "Yenile" önce eşitler, kendiliğinden tazeleme tutuş almaz
- [x] PM: emülatör + canlı panel §5 kabul, push
- [x] B2-6 dev + PM: ödeme şartı ve oda adı blur gelmeden çıkınca kaybolmaz (önceden var olan hata, cihazda doğrulandı)
- [x] Panel dev: yayın değişirken HTML dönen parça beyaz ekran yapmaz (`_headers` + tek yenileme)
- [x] Cloudflare Browser Cache TTL = Respect Existing Headers (PM, sahibinin isteğiyle; ölçüldü, `max-age=0`)

### BM2: panelde Katlama + sürüm kapısı 30 (`contracts/BM2_KATLAMA_ACILIS_CONTRACT.md`)

- [x] BM2 dev: migration, panel, testler, commit
- [x] PM: canlı prova, migration, panel + tablet denemesi, push (12-23; panelden eklenen Katlama tablete indi, geri alındı)

### Müşteri listesinde gruplama (`contracts/MUSTERI_GRUPLAMA_CONTRACT.md`)

- [x] Dev: ortak gruplama + tablet, commit
- [x] Dev: panel, commit
- [x] PM: emülatör + panel §4 kabul, push (12-23; AAB sonraki perdeci revizesiyle)
- [x] Ek: bayat 5 pgTAP düzeltildi (`925d8be`, canlı provada 183/183); panelde müşteri kartında ad kırpılmıyor (`287efd6`)

### Web Rapor + Muhasebe (`contracts/WEB_RAPOR_MUHASEBE_CONTRACT.md`)

- [x] RM1 dev: ortak hesap + testler, commit
- [x] RM2 dev: Muhasebe sayfası + Excel/PDF, commit
- [x] RM3 dev: ana sayfa raporu + grafikler, commit
- [x] PM: §8 kabul, push (12-23; canlı rakamlar SQL ile aynı, Excel hücreleri ve PDF denetlendi)

### Web Destek + Duyuru (`contracts/WEB_DESTEK_CONTRACT.md`)

- [x] DT1 dev: sunucu + pgTAP, commit
- [x] DT2 dev: panel talepler, commit
- [x] DT3 dev: duyuru + zil + tablet, commit
- [ ] PM: §7 kabul, canlı kurulum (sahibi onayı), push
- [x] DT4 dev: §8 görünüm revizesi (modal, e-posta görünümü), commit

### Ürün Takibi (`contracts/URUN_TAKIBI_CONTRACT.md`)

- [x] UT1 dev: sunucu tarihi + ortak hesap, commit
- [x] UT2 dev: panel, commit
- [x] UT3 dev: tablet, commit
- [x] PT dev: panelde işi tamamlama + belgeler Özet'te (`contracts/WEB_IS_TAMAMLA_CONTRACT.md`), commit
- [x] SG1 dev: Ürün Takibi föyü ortak kuralı (`contracts/URUN_TAKIBI_SIPARIS_GEC_CONTRACT.md`), commit
- [x] SG2 dev: panel, commit
- [x] SG3 dev: tablet, commit
- [x] SG4 dev: tablette Evet sonrası önizleme kapanır, üçüncü pasif neden, commit
- [x] HS dev: panelde Hesabım sayfası (`contracts/WEB_HESABIM_CONTRACT.md`), commit
- [x] YK1 dev: yönetici kayıtları sunucu + pgTAP (`contracts/YONETICI_KAYITLARI_CONTRACT.md`), commit; canlıya uygulanmadı
- [x] YK2 dev: panel `/admin/logs` + istemci hata bildirimi + giriş kaydı, commit
- [x] DR1 dev: yönetici destek sinyali sunucu + pgTAP (`contracts/DESTEK_ROZET_CONTRACT.md`), commit; canlıya uygulanmadı
- [x] DR2 dev: panel rozetleri (yönetici canlı, firma Destek rozeti), commit
- [x] DR3 dev: panelde açık yazışma ve liste anlık (vurgu, "Yeni mesaj"), commit
- [ ] PM: §7 kabul, canlı kurulum (sahibi onayı), AAB 1.0.23

## Dışa Aktar (contracts/DISA_AKTAR_CONTRACT.md)
- [x] DA1 panel: Verilerimi Dışa Aktar (Excel), commit
- [x] DA2 tablet: Yedek Al yalnız gönderilmemiş kayıt varken, commit; emülatör PM'de

## Takvim (contracts/WEB_TAKVIM_CONTRACT.md)
- [x] TK1 sunucu: `calendar_entries` + RPC'ler + üç bildirim, pgTAP
- [x] TK2 panel: takvim kayıtları, süzgeç çipleri, bildirim yönlendirme
- [x] Canlı kurulum + push (2026-12-24); tablet zilindeki iki yeni bildirim sonraki AAB ile

# Teslim Revize BO (föylerde müşteri adı + Rapor PIN'i) — 2026-12-24

Contract yok (küçük tur, PM yaptı). Kararlar: müşteri adı iki föyde de yazar (22 Aralık BH kararı geri alındı; telefon, adres ve dosya adı yine yok); Sipariş Föyü'nde model/renk belirgin, detayda "Toplama" yok (İmalat Föyü'nde kalır); Rapor 4 haneli PIN, isteğe bağlı, yalnız o tablette, hesap parolasıyla sıfırlanır.

- [x] Kod + testler (jest 3406/3406, tsc, panel build + lint)
- [x] Emülatör 1.0.30: üç föy, PIN koy / değiştir / kaldır, her girişte, arka plandan dönüşte ve yeniden başlatmada sorma, yanlış parola uyarısı
- [ ] PIN'i doğru hesap parolasıyla sıfırlama cihazda denenmedi (yalnız birim testi)

# Teslim Revize BP (stor çıta rengi çizimde) — 2026-12-24

Contract yok (küçük tur, PM yaptı). Seçilen çıta rengi çizimde çıtaya uygulanır (tuval, PDF, panel: tek kaynak `shared/drawing/layerDetails.ts`), altında ince kontrast kenar. BP2 (sahibi): 'Diğer' yazı alanı yerine renk seçici açar; seçilen renk metne girmez, belgede "Çıta: Diğer" yazar. Eski yazılı adlar renk seçilene kadar durur ve basılır.

- [x] Kod + testler (jest 3408/3408, tsc, panel build + lint)
- [x] Emülatör 1.0.31: tül arkasındaki storda siyah, beyaz, gold
- [x] BP2: jest 3410/3410, emülatör 1.0.32 / kod 33 ('Diğer'de seçilen renk tuvalde, yeniden açılışta duruyor)

# Teslim Revize BR (tuval pencereleri görsel tazeleme, tablet + panel) — 2026-12-24

Contract yok (küçük tur, PM yaptı, sahibi onayladı). Seçenekler: solda canlı önizleme, sağda tek satırlık seçenekler, çıta renk örnekleri. Ürün Ekle: her ürün kendi çizimiyle, eşit kartlar, bileşenler altta küçük. Perde menüsü: önizleme + ikonlu kartlar, birim fiyat boşsa Fiyat kartı kehribar. Çizim tarifi ortak (`shared/drawing/layerPreview.ts`, `productSample.ts`; tablet Skia, panel `layerPreviewSvg.ts`), yeni görsel yok. Panelde Seçenekler ve Ürün Ekle yan sayfa yerine ortada pencere. Ürün sırası ve dokunuş sayısı değişmedi.

- [x] Kod + testler (jest 3426/3426, tsc, panel build + lint)
- [x] Emülatör 1.0.33 / kod 34: üç pencere, altı ürün türü, küçük ekran, klavye
- [x] Panel yerel (örnek veri): canlı önizleme, ürün ekleme, Esc, telefon genişliği, koyu tema

# Adres isteğe bağlı (tablet + panel) — 2026-12-25

Küçük tur, PM yaptı, sahibi onayladı (`SIPARIS_AKISI_CONTRACT.md` §15). Ad ve telefon zorunlu, adres boş kalabilir; kartta kehribar "Adres girilmedi".

- [x] jest 3428/3428, tsc, panel build + lint
- [x] Emülatör 1.0.34 / kod 35: adressiz kayıt, yeniden açılışta duruyor
- [x] Panel yerel (örnek veri): adressiz kayıt, uyarı

# Katalog hızı + liste sayfalama, sürüm 1.0.35 — 2026-12-26

Küçük tur, PM yaptı, sahibi onayladı. Tablette sayfa düğmesi yok: düz kaydırma, yalnız görünen satır çizilir. Panelde Katalog, Markalar, iş satırları 50'şer sayfa; müşteri kartları "Daha Fazla Göster"; katalog sekmeleri tablo kartının içinde.

- [x] Kök neden: Hermes'te `localeCompare(x, 'tr')` / `toLocaleLowerCase('tr')`; yerine `compareTurkish` / `toTurkishLowerCase` (`shared/lib/text.ts`), sıralama diziye bağlı saklanır
- [x] Emülatör, 600 sahte ürün: katalog açılışı ~29 sn → 0,2 sn; arama tuş başına 0,1 sn
- [x] jest 3430/3430, tsc, panel build + lint
- [x] Emülatör 1.0.35 / kod 36: katalog listesi, satır menüsü, düzenleme formu, fiyat penceresinde ürün seçimi

# Katalogda marka süzgeci her sekmede, sürüm 1.0.36 — 2026-12-26

Küçük tur, PM yaptı, sahibi istedi. Grupta markalı ürün yokken süzgeç kalkıyordu; artık yerinde durur (panelde pasif seçim, tablette yalnız "Tümü"). Panelde Katalog ve Ayarlar sekmeleri kartla bütün (`FolderTabs`).

- [x] jest 3430/3430, tsc, panel build + lint
- [x] Emülatör 1.0.36 / kod 37: beş sekmede marka satırı, marka seçimi

# Yönetim paneli: Genel Bakış + görsel tur — 2026-12-26

PM yaptı, sahibi onayladı. Sunucu değişikliği yok (`admin_companies`, `admin_payment_notices` yeter).

- [x] `/admin` Genel Bakış: dört sayı, bekleyen işler, bitişi yaklaşan (14 gün) ve son kaydolan firmalar, il haritası (dashboard-template)
- [x] Ödeme, Firmalar, Silme, Destek, Kayıtlar, Ayarlar: klasör sekmesi; firma sayfası sayı kartları + sekmeler; Duyurular tek kart
- [x] Panel build, vue-tsc, lint; örnek veriyle bilgisayar, 390 px ve koyu tema; ödeme onayı sayılara yansıyor
- [ ] Aylara göre yeni kayıt grafiği: firma sayısı artınca

# Yönetim paneli: takip — 2026-12-26

PM yaptı, sahibi üç maddeyi ve gizlilik/KVKK ekini onayladı. Migration `20270102000000_admin_followup` uzakta.

- [x] Kullanım durumu: son kullanım (tablet açılışı + oturum), son sipariş; Genel Bakış "Aramanız iyi olur" (7 gün, süresizler hariç)
- [x] Görüşme notları + hatırlatma günü (`company_notes`, hesap silinince gider)
- [x] Kampanya sayacı (`panel/src/lib/campaign.ts`; dolunca `null`)
- [x] Gizlilik + KVKK metni: kullanım durumu ve görüşme notları. `activity_log` bilerek kullanılmaz (metin onu destek/hata gidermeye ayırır)
- [x] pgTAP 37/37, panel build/tsc/lint, örnek veriyle bilgisayar + 390 px + koyu tema

# Panel: destek gelen kutusu + geri düğmesi — 2026-12-26

- [x] `BackLink` ortak bileşen: 11 ekran; hedefte sorgu yoksa listenin son hâline döner (dashboard-template'ten, ok animasyonu bizim)
- [x] Destek: dashboard-template gelen kutusu düzeni; önizleme, sekme sayıları, arama, taslak, Ctrl+Enter, Gönder ve Kapat
- [x] Migration `20270103000000_support_inbox.sql` canlıda; pgTAP support 105/106 (3 numara önceden var: `rls_auto_enable`)

# Site: dar ekranda açılır menü — 2026-12-26

- [x] 1080 px altında menü düğmesi (JS'siz `<details>`), beş başlık + telefonda Ücretsiz Deneyin; bağlantı, dışarı dokunma ve Esc kapatır. 320–1440 denendi.

# Panel: kendi ipucu tasarımımız — 2026-12-26

- [x] Şablondan `TipHost`: öğeye `data-tip="Metin"` yazmak yeter (`data-tip-side` yön). Tarayıcı `title` ipucu kullanılmaz; yalnız ikonlu düğmede `aria-label` da gerekir. `ui/tooltip` kalktı.

# Panel: tema ve sekme geçiş animasyonu — 2026-12-26

- [x] Şablondan `ActiveIndicator` (seçili sekmenin zemini kayar) ve `theme-reveal` (yeni tema düğmeden daireyle açılır); tür ayarlarındaki iki seçici de kayar. Hareketi azaltan kullanıcıda ikisi de anında.

# Panel: veri beklerken iskelet — 2026-12-26

- [x] "Yükleniyor..." yazısı kalktı; `LoadingSkeleton` ortak bileşen, `QueryState`'in `skeleton` alanı sayfanın biçimini seçer (liste, tablo, rapor, detay, belge, takvim, ölçü ekranı)
- [x] Firma + yönetim ekranları önce/sonra karşılaştırıldı; açık/koyu, 390/900/1440

# Telefon sürümü: T0 ölçü ekranı denemesi — 2026-12-28

Taslak `contracts/TELEFON_T0_CONTRACT.md`. Aynı uygulama telefonda sade düzenle açılır.

- [x] Sahibi §3 ekran davranışını onaylar (2026-12-28, prototip `design/telefon/prototip.html`)
- [x] Dev: T0
- [ ] PM: emülatör doğrulaması, sonra sahibinin telefonunda deneme

**ASKIDA (2026-12-28):** sahibi telefonunda denedi; telefonda ölçü şimdilik yok, yerine panelin sade görünümü.

# Panel sade görünüm: telefonda iş takibi (SD1) — 2026-12-28

`contracts/PANEL_SADE_CONTRACT.md`

- [x] Prototip, sahibi onayladı (`design/telefon/takip-prototip.html`)
- [x] Dev: SD1
- [x] PM: denetim, sahibinin telefonunda deneme, push
- [x] SD1c: tam panel tablette/iPad'de dokunmaya uydu (düzen aynı; `@media (pointer: coarse)`, ölçü tuvalinde parmak hareketleri)
- [ ] SD1c: gerçek tablette/iPad'de deneme (ekran klavyesi dahil)
- [x] SD2: Gönder gerçek PDF dosyası paylaşır (cihazda üretilir; teklif, imalat föyü, sözleşme, sipariş föyü; sade + tam panel)
- [ ] SD2: gerçek telefonda WhatsApp'a gönderme denemesi (Android + iPhone)
- [x] SD3: Ana Ekrana Ekle yardımı (iPhone, iPad, Android, uygulama içi tarayıcı) + anlık bildirim kodu; yerelde uçtan uca denendi
- [x] SD3: canlı kurulum (migration `20270107000000_web_push.sql`, `push` işlevi, `app.push_setup`) — sahibi onayladı, 2026-12-28 kuruldu
- [x] SD3: gerçek Android telefonda deneme (2026-12-28: bildirim geldi, basınca Bildirimler açıldı)
- [ ] SD3: iPhone'da deneme (ana ekrandan, perdecinin telefonu)
- [x] SD1b: Ürünler sekmesi + işte Sipariş Föyü (sahibinin isteği), push

# Tablet: Rapor'da grafik (1.0.37 / kod 38) — 2026-12-28

- [x] Son 12 Ay grafiği (ciro + alınan para, aya dokununca tutarlar) ve ödeme türü çubukları; emülatörde 1.0.30 üstüne kurulumla denendi
- [ ] Play'e yükleme (sahibi)

# İşe girince önce özet + "Süre doldu" uyarısı (1.0.38 / kod 39) — 2026-12-28

`contracts/IS_GIRISI_OZET_CONTRACT.md`

- [x] Panel: sekmeler kalktı, "Ölçü" düğmesi, tuval her işte açılır (gerekirse salt okunur), canlı izleme tuvalde
- [x] Panel: süre dolunca düzenleme kendiliğinden sürer
- [x] Tablet: önce özet; emülatörde 1.0.30 üstüne kurulumla denendi
- [x] Play'e yükleme (sahibi, 2026-12-28 incelemeye gönderdi)

# Panele hangi cihazdan giriliyor — 2026-12-28

`contracts/PANEL_CIHAZ_CONTRACT.md`

- [x] Sahibi: contract ve hukuki metin onayı
- [x] Çıkışta oturumun silindiği yerel giriş sunucusunda görüldü
- [x] Aynısı canlıda deneme hesabıyla görüldü
- [x] Hukuki metin yayında (gizlilik + KVKK)
- [x] Sunucu: migration + pgTAP (yerelde 1366 test geçti)
- [x] Sunucu: canlıya kurulum (sahibi onayladı, 2026-12-28)
- [x] Panel: Cihazlar'da Web panel tablosu, Genel Bakış özeti
- [x] Genel Bakış kartı tablet uygulamasını da sayar (migration `20270111000000_admin_app_people`)

# Android telefon uygulaması (AT) — 2026-12-29

`contracts/ANDROID_TELEFON_CONTRACT.md`

- [x] PM: contract taslağı
- [x] Sahibi: contract onayı (2026-12-29)
- [x] Sahibi: kayıt yolu + Play kontrolü (telefona kuruluyor; kapatılmayacak, contract §7)
- [x] AT1: kabuk, İşler, Yeni İş, Ölçü (kod + PM denetimi)
- [x] AT1: sahibi kendi telefonunda dener
- [x] AT2: Perdeler (kod + PM denetimi)
- [x] AT2: sahibi kendi telefonunda dener
- [x] AT3: İş sayfası ve belgeler (kod + PM denetimi)
- [x] AT3: sahibi kendi telefonunda dener (2026-12-29, onaylı)
- [x] AT4: Bugün, Ürünler, Bildirimler, Rapor, hesap menüsü (kod + PM denetimi)
- [x] AT4: sahibi kendi telefonunda dener
- [x] AT4b: Takvim sekmesi, zil, telefon ve tablet ikonları, ekleme düğmesi (kod + PM denetimi)
- [x] AT4b: sahibi kendi telefonunda denedi (beğendi, 2026-12-29)
- [x] AT4c: tablette Takvim, telefonda kayan hafta şeridi, ekleme düğmesi liste başında (sözleşme §6f) (kod + PM denetimi)
- [x] AT4c: sahibi tablet görünümünü ve telefonunu dener (2026-12-29, onay; hafta başlığından ay takvimi dahil)
- [x] AT5: anlık bildirim (telefonda ve emülatörde denendi, 2026-12-29)
- [x] Yayın: gizlilik + KVKK metni canlıda
- [x] Yayın: derleme anahtarı kalktı, telefon düzeni her derlemede açık; 1.0.39 / kod 40
- [x] Yayın: mağaza metni ve görseller (sahibi Console'a ekledi, 2026-12-29)
- [x] AT6: telefonda sözleşme ve imza (contract §6h; kod + PM denetimi, emülatörde telefon + tablet)
- [ ] AT6: sahibi kendi telefonunda imza atar
- [x] AT6b: telefonda sözleşme maddesi girilir (Belgeler → Sözleşme ve hesap menüsü); klavye açıkken Kaydet görünür ve ilk dokunuşta çalışır
- [x] AT6c: Bugün ve Takvim bölümleri açılıp kapanır, seçim cihazda kalır; kayıtlar Randevular / Gelecek Ürünler / Diğer diye ayrılır (tablet Takvim dahil)
- [x] PS1: panel telefon görünümü, kabuk ve Bugün (`contracts/PANEL_TELEFON_DUZEN_CONTRACT.md`)
- [x] PS2: panel telefon görünümü, Takvim
- [x] PS3: panel telefon görünümü, İşler, Ürünler, iş sayfası, ölçü
- [x] DS1: duyuruda alıcı seçimi, okundu bilgisi, sunucu (`contracts/DUYURU_SECIM_CONTRACT.md`)
- [x] DS2: duyuruda alıcı seçimi, panel
- [x] Telefonda giriş ekranı rozeti büyütüldü (sonraki AAB, kod 42)
- [x] PS4: panel telefon görünümü, iş sayfası, ölçü, küçük düzeltmeler (DS turundan sonra)
- [x] Yayın: AT6 sonrası AAB yeniden alındı, mağaza metnindeki iki cümle güncellendi
- [x] Yayın: Play'e yükleme + Veri güvenliği formu (sahibi, 2026-12-29; 1.0.40 / kod 41 YAYINDA)
- [x] Telefonda Ürünler: süzgeç çipleri tek satır, yana kayar (1.0.40 / kod 41, incelemedeki kod 40'ın yerine)
- [x] AK: Android telefonda panelin telefon görünümü kapanır (`contracts/PANEL_ANDROID_KAPANIS_CONTRACT.md`, PS4'ten sonra)
- [ ] Yayından sonra: telefonda koyu tema, ardından tablette tuval dışı ekranlar (contract §7)
- [x] Tablet Rapor: "Alacaklar" kartı (kimde ne kaldı, kaç gündür; satır işin özetini açar). Tablet emülatöründe doğrulandı 2026-12-29; sonraki AAB ile çıkar.
- [ ] 1.0.42 / kod 43 (tablet alacak listesi): Play incelemesinde (sahibi gönderdi, 2026-12-29). 1.0.41 / kod 42 YAYINDA (2026-12-29).

### Perdeci revizeleri (2026-12-29, telefonla 6 madde)
- [x] Ürün durumu "İmalatta" → "Atölyede" (uygulama ve panel; sunucu bildirimi MT1 ile)
- [x] Siparişe dahil olmayan ürün teklifte yok (satır, çizim); imzalanmış sözleşmeler olduğu gibi kalır
- [x] Arşivde durum süzgeci ve grupları (panelde denendi)
- [ ] Üçü tablette denenir (1.0.43 ile)
- [x] MT1: montaj ve tamamlandı, veri + kurallar + sunucu (`contracts/MONTAJ_VE_TAMAMLANDI_CONTRACT.md`)
- [x] MT2: montaj ve tamamlandı, panel
- [x] MT3: montaj ve tamamlandı, tablet + telefon
- [x] TD: tedarikçiler, panel (`contracts/TEDARIKCI_CONTRACT.md`)

- [x] BO1: beklemede, kapora tarihi, fiyatsız işte para, raporda ön ödeme (`contracts/BEKLEMEDE_VE_ON_ODEME_CONTRACT.md`)
- [x] TM1: takvimde montaj işe yazılır, montaj saati, montaj satırında arama (`contracts/TAKVIM_MONTAJ_CONTRACT.md`)
- [x] IM1: tablet ve telefonda işlem mesajı (`contracts/ISLEM_MESAJI_CONTRACT.md`)
- [x] TT1: tablette Tedarikçiler ekranı (`contracts/TABLET_TEDARIKCI_CONTRACT.md`)

### Telefonda ilk kurulum (2026-12-31, `contracts/TELEFON_KURULUM_CONTRACT.md`)
- [x] TK1: telefonda Ayarlar sayfası, Katalog, Fiyat Ayarları; ürün sayfasında pile ve pay ekleme
- [x] TK2: ilk kurulum ve Başlangıç kartı
- [x] TK1b: telefonda Firma Bilgileri (1.0.44'e girer)
- [x] TK1 + TK2: PM denetimi, sahibinin telefonu, AAB (1.0.44 / 45; Play yüklemesi sahibinde)
- [x] TK4: tablette ilk kurulum (TK3'ten önce, 1.0.44 AAB'sine girer)
- [x] TK3a: panelin telefon görünümünde (iPhone) Ayarlar, Katalog, Pile Pay ve Türler
- [x] TK3b: panelin telefon görünümünde ilk kurulum ve Başlangıç kartı
- [x] Telefonda (Android + panel) iskonto, kapora, aksesuar, iş notu, iş iptali, kendi onay kutumuz (1.0.45)
- [x] Telefonda (Android + panel) Arşiv: arşivle, geri al, kalıcı sil (1.0.46)
- [x] Büyük logo bulut sınırına sığana kadar küçülür (1.0.47)
- [x] Telefonda (Android + panel) iş silme düğmesi, Müşteriler listesi ve müşteri sayfası (1.0.47)
- [x] Tablet ve telefonda işlem mesajı yeşil, paneldeki gibi (1.0.47)
- [x] İskonto Tutar / Yüzde / Bölen olarak girilir, duvar kağıdı adetle satılır (tablet, telefon, panel; 1.0.48)
