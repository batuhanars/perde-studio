# Müşteri Teklifi + İmalat Föyü (F1-9) — Contract

**Tarih:** 2026-10-13 · **PM:** Opus · **Dev:** Sonnet
**Kaynaklar:** isterler §3 F1-8 ("Belge üretimi kilitli sipariş üzerinden") ve F1-9 ("İki PDF, aynı veriden iki şablon · Müşteri Teklifi fiyatlı, iskonto dahil · İmalat Föyü fiyat YOK · çok sayfalı belge · föyde kalem sayısı düşmeyecek, sadece fiyat sütunu kalkacak"), isterler "PDF kararı" (`expo-print`, HTML şablon → PDF, cihazda, offline; Faz 1'de mail yok, paylaşım sayfası yeter), ekran haritası 2026-09-15 (firma adı + logo tablette, PDF'e basılır), tasarım `design/dc/Perde Cikti Ekranlari.dc.html` bölüm "BELGE ÖNİZLEME" + "TEKLİF / FÖY İÇERİĞİ" (değerler oradan), tasarım promptu madde 8 (çok sayfa), 9 (föyde kalem düşmesin), 10 (eksik ölçü `?` bilinçli karar).

**Sahibi kararları (2026-10-13):**
1. **Firma bilgisi:** Ayarlar'a "Firma Bilgileri" kartı, **ad + adres + telefon**. **Logo bu turda YOK** (perdeci dosyayı verince ayrı küçük tur); başlıkta logo yerine firma adının baş harfleri.
2. **Çıktı yolu: Paylaş + Yazdır.** Uygulama içi önizleme ekranı YOK, WebView paketi YOK.
3. **Yalnız kilitli siparişten** belge (isterler F1-8 aynen).
4. **Notlar hiçbir belgeye basılmaz** (pencere, parça, ürün, sipariş notu — hiçbiri).

İki tur: **D1** firma bilgileri (veri + Ayarlar kartı) → **D2** belge (model + HTML + PDF + düğmeler). Her turda `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor · emülatörde denendi. **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru; ham kontrol karakteri yazma.

---

## 1. Bu iş ne, ne değil
**Var:** Firma Bilgileri kartı · kilitli siparişte "Müşteri Teklifi" ve "İmalat Föyü" düğmeleri · her biri için Paylaş (PDF dosyası, sistem paylaşım sayfası) ve Yazdır (sistem yazdırma penceresi) · A4 dikey, çok sayfalı, gömülü yazı tipli, internetsiz çalışan PDF.
**Yok:** logo · uygulama içi önizleme · mail gönderimi (Faz 2) · sözleşme/imza (Faz 3) · notlar · sayfa numarası (B-i) · arşiv arama ve "eski siparişten yeniden üret" ekranı (F1-10; bu turun belgesi zaten her an aynı veriden yeniden üretilir) · model no / KDV / yuvarlama (kural 4) · personel.

## 2. Kararlar: KİLİTLİ

**B-a. Firma bilgisi (D1).** `ShopSettings`'e `shopName`, `shopAddress`, `shopPhone: string | null` eklenir. Saklarken `normalizeOptionalText` (kırp, boş → `null`; `""` saklanmaz). Store: `catalogStore`'da tek eylem `setShopInfo({ name, address, phone })` (pay ayarının yazıldığı yolla aynı; kalıcı yazım store farkından).
- **Ayarlar ekranı:** mevcut iki kartın yanına üçüncü kart **"Firma Bilgileri"**. Kartta üç satır (Firma adı / Adres / Telefon), boş değer "—". "Düzenle" → mevcut `FormModal` deseniyle üç alan: Firma adı, Adres (çok satırlı), Telefon (`phone-pad`); `useFieldChain` ile "İleri"; Kaydet / Vazgeç. Ayar ekranında **hiçbir alan zorunlu değil** (zorunluluk belgede, B-f).
- Kartlar dar ekranda alt alta iner (flex-wrap ya da `SUMMARY_STACK_BELOW` benzeri mevcut eşik; piksel sabiti yok, kural 7). Dev seçtiğini notlara yazar.
- Karttaki kısa açıklama: "Teklif ve imalat föyünün başlığına basılır."

**B-b. Kilit şartı ve düğmelerin yeri (D2).** Sipariş Özeti tutar kartında (`MoneyCard`), kilit düğmesinin bulunduğu alanda:
- **Kilitliyken:** üstte iki düğme yan yana (dar kartta alt alta) **"Müşteri Teklifi"** ve **"İmalat Föyü"** (ikincil stil: beyaz zemin, `primary-border`, `primary-dark` yazı), altında bugünkü "Siparişi Düzenlemeye Aç".
- **Kilitsizken:** belge düğmesi çizilmez; "Siparişi Kilitle"nin altında soluk küçük metin **"Belge için siparişi kilitleyin."** Pasif (gri) düğme çizilmez.
- Düğmeler yeni bir bileşende (`src/screens/summary/DocumentButtons.tsx`), `MoneyCard` yalnız yerleştirir.

**B-c. Paylaş / Yazdır (D2).** Belge düğmesine dokununca mevcut `ActionMenu` iki satırla açılır: **"Paylaş"**, **"Yazdır"** (ikonlar `Icon` setinde varsa onlar; yoksa mevcut desenle eklenir, dev notlara yazar).
- **Paylaş:** `Print.printToFileAsync({ html, width: 595, height: 842 })` → üretilen dosya cache dizininde **`Teklif-<no>.pdf`** / **`Imalat-Foyu-<no>.pdf`** adına taşınır (aynı ad varsa üzerine yazılır; ASCII, müşteri adı dosya adına girmez) → `Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: <belge adı> })`.
- **Yazdır:** `Print.printAsync({ html })` (sistem penceresi; "PDF olarak kaydet" de orada).
- Hazırlanırken basılan düğmenin metni "Hazırlanıyor…" olur, iki belge düğmesi de dokunulamaz (çift üretim yok). Bitince ya da hata olunca geri döner.
- Hata: `Alert` "Belge hazırlanamadı" + kısa metin. Kullanıcının paylaşım/yazdırma penceresini kapatması hata DEĞİLDİR, uyarı çıkmaz. `Sharing.isAvailableAsync()` `false` ise `Alert` "Bu cihazda paylaşım kullanılamıyor."

**B-d. Belge içeriği (D2).** İki belge **aynı görünüm modelinden** çıkar; fark yalnız fiyat alanlarının varlığı. Tasarımdaki düzen (dc.html "TEKLİF / FÖY İÇERİĞİ"):
1. **Başlık (yalnız ilk sayfa):** solda baş harf kutusu (teal zemin, beyaz) + firma adı + altında adres ve telefon (boşsa o satır yok). Sağda belge adı büyük harf ("MÜŞTERİ TEKLİFİ" / "İMALAT FÖYÜ"), "Sipariş #N" (`formatOrderNumber`), tarih = **kilit tarihi** `GG.AA.YYYY` (`lockedAt`'ten; üretim anı DEĞİL: aynı sipariş yarın yeniden üretilince aynı tarih çıksın). Alt çizgi teal 2px.
   - **Baş harfler:** firma adının ilk iki kelimesinin ilk harfleri, Türkçe büyük harf (`toTurkishUpperCase`); tek kelimeyse ilk iki harfi. Saf fonksiyon, testli.
2. **Müşteri satırı:** solda "MÜŞTERİ" etiketi, ad, adres, telefon (boşsa satır yok). Sağda "TESLİM" etiketi, teslim tarihi (`formatDeliveryDate`, boş "—"), altında "N oda · N pencere" (siparişin tamamı, özet ekranındaki sayımla aynı).
3. **Oda blokları:** ölçü ekranı sırasıyla (oda → pencere → katman). **Ürünü olmayan pencere ve oda basılmaz** (özet ekranıyla aynı kural). Oda başlığı: oda adı büyük harf + ince çizgi + (yalnız teklifte) oda ara toplamı. Odada basılan pencere birden çoksa her pencerenin üstünde "Pencere N" (`sortIndex + 1`, ölçü ekranıyla aynı numara); tek pencereyse yazılmaz.
4. **Pencere bloğu:** solda pencere çizimi (B-e), sağda ürün tablosu. Sütunlar: **Tür · Kumaş · Ölçü · Miktar** ve yalnız teklifte **Birim · Tutar**.
   - **Tür:** `productLayerLabels` etiketi; rüstikli fon "Sol Fon · Rüstik"; pencerede birden çok cam varsa mekanik "Stor 1 · Cam 2" (`glassOrdinal`). Rozet renkleri `src/theme/chipColors.ts`'ten; yeni renk uydurulmaz.
   - **Kumaş:** `fabricLabel`, seçilmemişse "—"; pile varsa sonuna " · <pile adı>".
   - **Ölçü:** fon ve mekanik `G × Y`, boş değer **kehribar `?`** (eksik ölçü; tasarım promptu madde 10'un kararı: teklifte de basılır, teyit belgesidir). Tül ve güneşlik: genişlik `effectiveWidth`, yükseklik kendi değeri; boşları **"—"** (isteğe bağlı ölçü, eksik sayılmaz; kehribar değil).
   - **Miktar:** `formatQuantity` (boş "—"). **Birim:** `formatMoneyAmount` (boş "—"). **Tutar:** `formatMoney` (boş "—").
5. **Aksesuar bloğu:** yalnız sipariş kalemi varsa. Başlık "AKSESUAR" + (teklifte) aksesuar ara toplamı. Sütunlar: **Ürün · Miktar** (+ teklifte **Birim · Tutar**). Miktar sayı + birim (`fabricUnitLabel`), boş "—".
6. **Tutar kutusu (yalnız teklif):** sağa yaslı, `MoneyCard`'ın satırlarıyla **birebir aynı sıra ve etiket**: Liste Toplamı · İskonto · Anlaşılan Tutar · Aksesuar (iskonto dışı) · Genel Toplam · Alınan Kapora · Kalan. Değerler `orderMoney`'den; iskonto ve kapora `null` ise "—", iskonto "−X TL" (özet ekranındaki biçim). Genel Toplam ve Kalan vurgulu. Fiyatı eksik satır (ürün + kalem) varsa kutunun altında kehribar tek satır: **"N satırın fiyatı eksik; toplama dahil değil."**
7. **Föy:** başlık, müşteri, oda/pencere/çizim, tablo ve aksesuar **aynı**; fiyat sütunları, oda/aksesuar ara toplamları, tutar kutusu, eksik fiyat satırı **yok**. **Föydeki ürün satırı + kalem sayısı teklifinkine eşittir** (isterler F1-9). Fiyat föy HTML'ine `display:none` ile de girmez: **HTML'de hiç yoktur** (PDF'te gizli metin seçilip okunabilir).
8. **Notlar** hiçbir belgede yok (sahibi kararı 4).

**B-e. Pencere çizimi (D2).** Saf fonksiyon, pencereden **satır içi SVG** dizgesi üretir (Skia DEĞİL; tuval bileşenleri kullanılmaz). Ölçüler `viewBox` içinde; belgedeki genişliği CSS oranıyla (tasarımda çizim ≈ tablo genişliğinin %25'i).
- Gövde dikdörtgeni; üstte her genişlik parçası için ⊓ işareti ve üstünde ölçüsü. Parça oranları **mevcut `segmentDisplayWeights`** ile (boş ölçüyü o zaten ele alıyor; ikinci bir ağırlık hesabı yazılmaz).
- Cam parçalar açık teal zemin (`#EAF4F3`, kenar `#0E7C73`), duvar parçalar beyaz.
- Sol yükseklik solda, sağ yükseklik sağda (dikey yazı ya da yan etiket; dev tasarıma en yakını seçer).
- Mekanik ürünlerin kısa büyük harf adı (STOR / JALUZİ / PLİSE) bağlı oldukları camın içinde; aynı camda birden çoksa alt alta. Tül, fon, güneşlik çizilmez (tabloda var).
- Boş ölçü: kehribar `?` (metin `#C97708`, zemin `#FDF0DA`, kenar `#E79B23`).
- Altında "Toplam N cm" (`totalWidth`; boşsa "Toplam ? cm" kehribar).
- Parçasız pencere patlamaz: boş gövde + "Toplam ? cm".

**B-f. Firma adı boşsa (D2).** Belge düğmesine dokununca menü açılmaz, `Alert`: başlık **"Firma adı eksik"**, metin **"Belgenin başlığı için Ayarlar'dan firma adını girin."**, düğmeler "Vazgeç" / **"Ayarlar'a Git"** (`/settings`). Adres ve telefon boşsa engel yok.

**B-g. Yazı tipi: gömülü, internetsiz (D2).** Barlow (400, 600, 700) ve Barlow Semi Condensed (600, 700, yalnız rakamlarda; tasarımdaki gibi) **base64 `@font-face`** olarak HTML'e gömülür. Kaynak: uygulamanın zaten paketlediği `@expo-google-fonts` modülleri (`expo-asset` ile yerel dosya → base64). **Google Fonts linki ve herhangi bir dış URL YASAK** (sahada internet yok). Base64 bir kez yüklenip modül içinde önbelleğe alınır. Yükleme başarısız olursa belge sistem sans-serif ile **yine üretilir** (`console.warn`), kullanıcı durdurulmaz.

**B-h. Renkler.** Tasarım değerleri (dc.html): teal `#0E7C73`, koyu `#0B5D56`, metin `#14201F`, ikincil `#3A4C4D`, soluk `#6C7B7D`, etiket `#8B999B`, çizgi `#E3E9E9`, tablo başlık zemini dc.html'deki `headRowStyle` değeri. HTML şablonunda tek bir sabit nesnede toplanır; ekran token'larıyla aynı değerse `theme`'den okunur, kopya renk yazılmaz.

**B-i. Sayfa düzeni.** A4 dikey (595 × 842 pt), kenar boşluğu `@page { margin: … }` ile (dev Android'de ölçer, notlara yazar). **Pencere bloğu sayfa arasında bölünmez** (`break-inside: avoid`); oda başlığı bir sonraki satırından ayrılmaz (`break-after: avoid`); tutar kutusu bölünmez. Firma başlığı yalnız ilk sayfada. **Sayfa numarası yok** (Android WebView / iOS WKWebView'da `@page` kenar kutuları tutarsız; cihazda 2+ sayfa görülür, gerekirse ayrı tur).

**B-j. Mimari ve dosyalar.** Ekran compose eder, iş saf fonksiyonlarda:
- `src/domain/document.ts` (saf): `buildOrderDocument(input, kind)` → `OrderDocument` görünüm modeli, `kind: 'quote' | 'production'`. Bütün metinler hazır biçimli gelir. **Föy modelinde fiyat alanı tip düzeyinde yoktur** (ayrık birleşim ya da `prices: null`; dev seçer, notlara yazar).
  - **DRY:** ürün satırı bilgisi (etiket, kumaş, pile, miktar, birim fiyat, tutar) bugün `orderSummaryRows` içinde kuruluyor. Tek satırı kuran kısım `summaryRow(...)` olarak dışarı alınır; hem özet hem belge onu kullanır. İkinci bir kopya yazılmaz. Özet ekranının davranışı değişmez (mevcut testler geçer).
- `src/documents/windowSketch.ts` (saf): B-e, SVG dizgesi.
- `src/documents/renderDocumentHtml.ts` (saf): `OrderDocument` + font CSS → HTML. **Kullanıcı metninin tamamı `escapeHtml`'den geçer** (firma, müşteri adı/adres/telefon, oda adı, kumaş, pile, aksesuar adı). `escapeHtml` testli.
- `src/documents/documentFonts.ts` (yan etkili): B-g.
- `src/documents/exportDocument.ts` (yan etkili): `shareOrderDocument`, `printOrderDocument` (B-c).
- `src/screens/summary/DocumentButtons.tsx`, `src/screens/settings/ShopInfoCard.tsx` (+ form kutusu).
- Belge store'a yazmaz; hiçbir şey saklanmaz (PDF dosyası yalnız cache'te, paylaşım için).

**B-k. Yeni paket: `expo-print`** (SDK 54'ün sürümü; `npx expo install expo-print`'in seçtiği). **Kurulum tuzağı:** `npx expo install` ERESOLVE ile düşerse expo'nun seçtiği sürümle `npm install expo-print@<sürüm> --force`. **`--legacy-peer-deps` YASAK** (lockfile'dan `expo-linking`'i siliyor). Kurulumdan sonra lockfile farkı kontrol edilir; yalnız beklenen paketler değişmeli. `expo-asset` doğrudan bağımlılık değilse aynı yolla eklenir. Native modül: emülatörde yeni derleme gerekir.

**B-l. Ayarlar düzeni: firma kartı + sekmeler (Tur D1b, sahibi kararı 2026-10-13, aynı gün ikinci hâli; ilk "iki eşit sekme" hâlinin yerine geçer).** Sahibinin sözü: "aynı ekranda durmasınlar, karmaşık ve sıkışık görünür … müşteri detay ekranı gibi … yeni modüller geldikçe o tab yapısı büyür."
- **Üstte tam genişlik Firma Bilgileri kartı**, müşteri detayındaki bilgi kartı (`CustomerInfoCard` + `customerInfoLayout`) deseniyle: solda baş harf kutusu (logo yeri; logo turu gelince oraya logo girer, şimdi B-d'deki baş harf fonksiyonu, firma adı boşsa kutuda "?" değil boş soluk kutu), yanında firma adı (büyük), adres, telefon; boş alan "—"; sağda "Düzenle" (D1'deki `ShopInfoFormBox`). Kartın açıklama satırı "Teklif ve imalat föyünün başlığına basılır." kalır.
- **Kartın alt kenarında, kartın İÇİNDE sekme çubuğu** (ince ayraç çizgisinin altında). Bugün iki sekme: **"Pile Türleri"** · **"Kumaş Payı"**. Sekme listesi tek bir dizi/sabitten üretilir; yeni modül (Personel, Sözleşme Metni …) bir eleman eklenerek gelir.
- **Kartın altında seçili sekmenin içeriği**, tam genişlik: "Pile Türleri" → mevcut `PleatTypesCard`; "Kumaş Payı" → mevcut `AllowanceCard`. Kartların içi değişmez; yalnız yerleşim. Dar ekran kuralı (`SETTINGS_STACK_BELOW`) bu düzende gereksizse kaldırılır (dev notlara yazar).
- **Görsel:** yeni desen uydurulmaz. Sekme çubuğu tasarımdaki Belge Önizleme anahtarının değerleriyle (dc.html `docTab`: `#F1F4F4` zemin, `#DFE5E6` kenar, seçili sekme beyaz + teal yazı); dokunma hedefi `TOUCH` token'larından. Kart değerleri `CustomerInfoCard` ile aynı token'lar.
- **Varsayılan sekme "Pile Türleri".** `/settings?tab=allowance` Kumaş Payı'nı açar. Firma bilgisi sekme değil, her sekmede üstte görünür; bu yüzden B-f'nin `/settings?tab=shop` rotası Ayarlar'ı varsayılan sekmeyle açar (bilinmeyen `tab` değeri varsayılana düşer).
- Sekme durumu saklanmaz; yalnız ekran durumu.
- Bileşenler `src/screens/settings/` altında (`ShopInfoCard` yeniden yazılır, `SettingsTabs.tsx`). İkinci kullanım yoksa paylaşılan klasöre taşınmaz (Rule of Three).

## 3. Şema: migration v6 (D1)
```sql
ALTER TABLE shop_settings ADD COLUMN shop_name TEXT;
ALTER TABLE shop_settings ADD COLUMN shop_address TEXT;
ALTER TABLE shop_settings ADD COLUMN shop_phone TEXT;
```
`NOT NULL` / `DEFAULT ''` YOK. `rows.ts` (kolon listesi, `settingsToRow`, `rowToSettings`), `loadAll`, persister farkı, yedek: yeni kolonlar. v5 yedeği v6'ya geri yüklenir (firma bilgisi `NULL`). `defaultShopSettings()` üç alanı `null` döner.

## 4. Testler (zorunlu)
**D1**
1. Migration v5 → v6 ve v1 → v6 zinciri: siparişler, ölçüler, fiyat, iskonto/kapora/kalem, kilit, pay ayarı yerinde; yeni kolonlar `NULL`.
2. Yedek round-trip firma bilgisiyle; v5 yedeği v6'ya `null` firma bilgisiyle açılır.
3. `setShopInfo`: kırpma, boş → `null`, pay ayarına dokunmaz, kalıcı yazım üretir.

**D2**
4. `buildOrderDocument`: (a) teklif ve föyde ürün satırı + kalem sayısı eşit; (b) föy modelinde fiyat yok; (c) ürünsüz pencere ve oda düşer; (d) "Pencere N" yalnız odada birden çok basılan pencere varken; (e) "Sol Fon · Rüstik", "Stor 1 · Cam 2" etiketleri; (f) ölçü metni: fon/mekanik boşta `?` (eksik işaretli), tül/güneşlik boşta "—"; (g) tutar satırları `orderMoney` ile aynı, iskonto/kapora `null` → "—"; (h) eksik fiyat satırı sayısı doğru, yoksa satır yok; (i) tarih `lockedAt`'ten; teslim boş → "—".
5. `renderDocumentHtml`: föy HTML'inde "TL" geçmez ve fixture'daki hiçbir birim fiyat/tutar dizgesi geçmez; teklifte geçer. Müşteri adı `<b>&"` kaçışlı basılır. HTML'de `fonts.googleapis`, `<link` ve `src="http` yok.
6. `windowSketch`: parça sayısı kadar ⊓; boş ölçüde `?` + kehribar renk; mekanik etiketi bağlı olduğu camda; parçasız pencere patlamaz.
7. Baş harf fonksiyonu: "Yıldırım Perde Dekorasyon" → "YP", "ışık perde" → "IP", tek kelime "Zengi" → "ZE", boş/null güvenli.
8. `summaryRow` çıkarıldıktan sonra mevcut özet testleri değişmeden geçer.

## 5. Turlar

### Tur D1: Firma bilgileri
§3 · B-a · testler 1–3. Emülatör: v5 verili uygulama v6'ya açılır, veri yerinde; Ayarlar'da üç kart; Firma Bilgileri gir → Kaydet → force-stop → aç → yerinde; boşaltınca "—"; dar pencerede kartlar taşmıyor.

### Tur D2: Belge
B-b … B-k · testler 4–8. Emülatör: kilitsiz siparişte "Belge için siparişi kilitleyin."; firma adı boşken uyarı + Ayarlar'a Git; kilitli siparişte Müşteri Teklifi → Paylaş → PDF üretiliyor (dosya `adb pull` ile çekilir, sayfa sayısı ve metin dev notlarına); İmalat Föyü → Paylaş; Yazdır → sistem penceresi açılıyor; **uçak modunda** (emülatör ağı kapalı) üretim çalışıyor. Çekilen PDF'lerin metninde föyde "TL" yok.

### Tur D1b: Ayarlar sekmeleri (D2'den sonra)
B-l. Emülatör: Ayarlar üstte firma kartı + kart içinde "Pile Türleri | Kumaş Payı" çubuğu ile açılır, varsayılan Pile Türleri; sekme değişimi içeriği değiştirir; Düzenle/Kaydet çalışır; özetteki "Firma adı eksik → Ayarlar'a Git" Ayarlar'ı firma kartı görünür açar; `?tab=allowance` Kumaş Payı'nı açar; dar pencerede taşma yok.

## 6. PM cihaz doğrulaması (D2 sonrası, SM-X210, release APK)
1. Kaldırmadan kurulum; veriler yerinde; Ayarlar'da Firma Bilgileri boş → doldur → force-stop → yerinde.
2. Kilitsiz siparişte belge düğmesi yok, "Belge için siparişi kilitleyin." var.
3. Firma adı boşken belge düğmesi → "Firma adı eksik" → Ayarlar'a Git Ayarlar'ı açıyor, firma kartı üstte. Kart içindeki "Pile Türleri | Kumaş Payı" sekmeleri arası geçiş.
4. Kilitli Fiyat Test #6 → Müşteri Teklifi → Paylaş → Drive. PDF bilgisayarda açılır ve **ölçülür**: tutar kutusu özet ekranıyla birebir; eksik ölçü kehribar `?`; Türkçe karakterler doğru; yazı tipi Barlow (PDF font listesinde gömülü).
5. İmalat Föyü → Paylaş: satır sayısı teklifle aynı; PDF metninde "TL" ve fiyat dizgesi yok (metin çıkarılarak aranır).
6. Çok sayfa: en az 6 odalı kilitli sipariş → 2+ sayfa; hiçbir pencere bloğu sayfa arasında bölünmüyor.
7. **Uçak modunda** iki belge de üretiliyor, yazı tipi yine gömülü.
8. Yazdır → sistem yazdırma penceresi açılıyor, önizlemede belge görünüyor.

Sonuç bu bölüme yazılır; geçerse push, contract arşive.

## 7. Bekleyen (bloklamaz, sahibine)
- "Tamamlandı" ve "Ölçü alınıyor" rozetleri aynı yeşil (kilit turundan devreden soru).
- Logo turu: perdeci logo dosyasını verince.

## 8. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

### D1 notları (dev, 2026-10-13)
- **Dar ekran çözümü:** `SettingsScreen` `useWindowDimensions` ile `SETTINGS_STACK_BELOW = 960` dp (`theme/layout.ts`) altında üç kartı alt alta dizer (`gap-[18px]` sütun), üstünde `flex-row`. flex-wrap değil: kartlar `flex-1`, wrap tetiklenmez. Mevcut iki karta dokunulmadı. Eşik dev kararı; değiştirmek isterseniz tek sabit.
- **Adres alanı:** çok satırlı (`multiline`) ama Enter satır eklemez, sonraki alana geçer (`useFieldChain` `submitBehavior: 'submit'`); alan sarar. Sıra contract'taki gibi Firma adı, Adres, Telefon.
- **Eski testlerde sürüm numarası:** v3/v4/v5/migrations/backup testlerindeki hard-coded `toBe(5)` güncel sürüm olarak `toBe(6)` yapıldı (önceki turlardaki desen). `ShopSettings` literal'i kullanan testler `...defaultShopSettings()` ile genişletildi.
- **Emülatör (emulator-5554, release APK; DB sorgusu yok, release derleme `run-as`a kapalı, doğrulama ekran üzerinden):** v5 release APK (`d2f4e54` öncesi derleme) kurulu, müşteri "Ayse" eklendi; yeni APK `install -r` ile üstüne kuruldu: açılışta çökme yok, Müşteriler'de Ayse + 5551112233 yerinde. Ayarlar'da üç kart (Firma Bilgileri / Pile Türleri / Kumaş Payı), firma alanları "—". Düzenle: Yildirim / Ataturk / 5321112233 girildi (Enter ile alanlar arası geçiş, adreste satır eklenmedi), Kaydet; kart değerleri gösterdi; force-stop + yeniden açılışta yerinde. Üç alan silinip Kaydet: kart "—" ve force-stop sonrası "—". Dar pencere: `wm size 1800x1600` (900 dp) kartlar alt alta, taşma yok, "Düzenle" tam genişlik; `wm size reset` ile geri alındı. Pay ayarının v5->v6 geçişte yerinde kaldığı yalnız birim testle doğrulandı (emülatörde pay girilmedi).

### D1 sonucu (PM denetimi, 2026-10-13, `7dacf3c`)
tsc temiz, jest 890/890. Migration v6 + `rows.ts` kolon listesi (yedek ve fark kendiliğinden taşıyor), `setShopInfo` `normalizeOptionalText`'ten geçiyor, v5 yedeği → null firma bilgisi testli. Ayarlar: `SETTINGS_STACK_BELOW` altında alt alta (kabul). Emülatörde gir/kaydet/force-stop/boşalt ve dar pencere doğrulandı. Push edildi.
**D2'ye eklenen (PM):** dev D1 emülatöründe "pile türü eklemeyi denedim ama kaydedilmedi" diye not düştü. D2 başında emülatörde yeniden üret: Ayarlar → Pile Türleri → ekle (ad + katsayı) → Kaydet. Kaydediliyorsa notlara "üretilemedi" yaz; kaydedilmiyorsa DÜZELTME, adımları ve gördüğünü §8'e yaz, PM'e dön.

### D2 notları (dev, 2026-10-13)
- **Pile türü yeniden üretimi (PM isteği): ÜRETİLEMEDİ, yani kaydediliyor.** Release APK, emülatör: Ayarlar → Pile Türleri → "+ Pile Türü Ekle" → Ad "Pile 3lu3", Katsayı 3 → Kaydet: listeye "Pile 3lu3 ×3" eklendi, force-stop + yeniden açılışta yerinde. D1'deki "kaydedilmedi" büyük olasılıkla `adb input` ile klavye açılınca modalın yukarı kayması: ilk alana yazınca klavye modalı kaydırıyor, ikinci alana atılan sabit koordinatlı dokunuş yanlış yere düşüyor (bende de oldu: "3" Ad alanına yazıldı, Katsayı boş kaldı, Kaydet'e basılamadı). Uygulama hatası bulunmadı.
- **Paket:** `expo-print ~15.0.8` ve `expo-asset ~12.0.13` (doğrudan bağımlılık değildi, `expo/node_modules/expo-asset` altında iç içeydi). `npx expo install expo-print` ERESOLVE ile düştü (package.json'a satırı yazıp çıktı), `npm install expo-print@~15.0.8 expo-asset@~12.0.13 --force` ile kuruldu. `git diff package-lock.json`: yalnız `node_modules/expo-print` eklendi, `node_modules/expo-asset` aynı sürüm (12.0.13) olarak köke taşındı (`expo/node_modules/expo-asset` kalktı), kök bağımlılık listesine iki satır; `expo-linking` yerinde, başka paket değişmedi.
- **`@page` kenar boşluğu:** `PAGE_MARGIN = '28px 32px'`. Android'de ölçüm (PyMuPDF, metin kutusu): sayfa 594,96 × 840,96 pt (A4); CSS px → pt çarpanı 0,75; sol/sağ metin sınırı x = 24,0 / 571,5 pt (= 32 px sol, ~23,5 pt sağ), üst y = 20,2–21,0 pt (= 28 px). Yani `@page` kenar boşluğu Android'de uygulanıyor, sayfa genişliği ≈ 793 CSS px. iOS WKWebView'da `@page` margin'in tutup tutmadığı BİLİNMİYOR (iPad yok, ölçülemedi); iPad'e geçince ölçülmeli, tutmazsa gövdeye padding.
- **Föy modeli tip biçimi:** ayrık birleşim (`OrderDocument = QuoteDocument | ProductionDocument`, ayırıcı `kind`). Satır/oda/aksesuar fiyat alanları yalnız `Quote*` tiplerinde (`LinePrice`, `subtotal`, `money`, `missingPriceNote`); `ProductionDocument`'te bu alanlar yok (test 4b JSON'da anahtar yokluğunu ve "TL" yokluğunu denetler). Föy, aynı kurucudan fiyatlı modelin fiyat alanları ayıklanarak türer (satır sayısı eşitliği garanti). Çizimdeki "toplam" alanı fiyatla karışmasın diye `overall` adlı.
- **Renkler:** `tailwind.config.js` JS + NativeWind preset'i çalışma zamanında paketlenmediği için `theme/` altında okunabilecek TS kaynağı yok; `src/documents/documentColors.ts` tek nesne, değerler tasarım/token'ın birebir kopyası (`chipColors.ts` ile aynı gerekçe). Rozet: jaluzi ve güneşlik uygulamadaki gibi nötr (yeni renk uydurulmadı).
- **Ortak çıkarımlar (DRY):** `summaryRow` çıkarıldı (özet davranışı değişmedi, 890 mevcut test aynen geçti); ek olarak `MONEY_LABELS` ve `formatDiscount` `orderSummary.ts`e alındı, `MoneyCard` ve teklif aynı etiketleri/iskonto biçimini kullanıyor.
- **Belge düğmeleri yerleşimi:** `flex-row flex-wrap`, her düğme `flexBasis: '45%'` + `flexGrow: 1` (dar kartta wrap ile alt alta). Düğmeye dokununca `ActionMenu` (ikonlar `share`, `print`, set'te vardı). "Ayarlar'a Git" `/settings?tab=shop` açıyor (PM'in ek isteği; parametre D1b'ye kadar yok sayılıyor, emülatörde Ayarlar açıldı).
- **Teklif tutar kutusu tonları:** yalnız "Genel Toplam" ve "Kalan" teal dolgulu (vurgulu); diğer satırlar nötr. MoneyCard'da "Anlaşılan Tutar" da açık teal; belgede sadeleştirdim (contract: "Genel Toplam ve Kalan vurgulu").
- **Sayfa kırılımı gözlemi:** pencere bloğu hiç bölünmedi (6+ odalı sipariş, 3 sayfa). Oda başlığı sayfa sonuna yalnız kalmadı. Bir odanın pencereleri sonraki sayfaya taşınınca o sayfanın başında oda başlığı YOK ("Pencere 2" tek başına başlıyor, bkz. Teklif-143 sayfa 3 üstü). Contract'ta "devam başlığı" yok, eklemedim; istenirse küçük tur.
- **Yazdır:** `printAsync` Android'de sistem yazdırma penceresini açıyor; varsayılan seçili yazıcı ağdaki HP idi ("This printer isn't available" gösterdi); "Save as PDF" seçilince 3 sayfa önizleme geldi (A4). Kullanıcının pencereyi kapatması (geri tuşu) uyarı çıkarmadı.
- **Test düzeneği (emülatör):** gerçek veriyle elle sipariş kurmak yerine Python ile v6 şemalı bir yedek `.db` üretip uygulamanın "Yedekten Geri Yükle" akışıyla yükledim (betik scratchpad'de `mkbackup.py`). Release APK'yı PDF'leri `run-as` ile çekebilmek için geçici `debuggable true` ile derledim (yalnız gitignore'daki `android/app/build.gradle`'da, geri alındı, commit'te yok).

### D2 sonucu (PM denetimi, 2026-10-13, `0820586` + `7c8fa6b` + `de6f9fc`)
tsc temiz, jest 913/913. Lockfile: yalnız `expo-print` eklendi, `expo-asset` aynı sürümle köke çıktı, `expo-linking` yerinde. PM PNG'leri inceledi: #142 teklif para zinciri elle toplandı (oda 100.060 + 2.613 = 102.673 → −2.000 → 100.673 → +4.500 → 105.173 → −5.000 → 100.173 ✓), eksik fiyat 3 satır doğru (tül 2,5'lu birim yok, plise miktar yok, halka birim yok); föy aynı satırlar, fiyat yok; #143 3 sayfa, pencere bloğu bölünmüyor, oda başlığı yetim kalmıyor. Pile türü "kaydedilmedi" bulgusu uygulama hatası değil (adb dokunuşu klavye açılınca kayan modalda yanlış yere düşüyor).
**Dev notlarına karar:** (1) devam başlığı → aşağıdaki D2b. (2) `documentColors.ts` kopya değerler kabul (Tailwind config JS, TS kaynağı yok). (3) belgede yalnız Genel Toplam + Kalan vurgulu kabul. (4) `MONEY_LABELS` / `formatDiscount` DRY kabul.

### Tur D2b: Pencere etiketi oda adını taşır (PM, cihaz öncesi)
Odası sayfa arasında bölünen pencere yeni sayfada odasız başlıyor ("Pencere 2", `Teklif-143-p3.png`). İmalatçı föyü sayfa sayfa okur. **Karar:** odada birden çok basılan pencere varken etiket **"<Oda adı> · Pencere N"** (oda adı belgedeki gibi, kaçışlı; ör. "Salon 1 · Pencere 2"). Tek pencereli odada etiket yine yok. B-d/3 buna göre okunur. Test §4/4(d) güncellenir. CSS ile sayfa başı yakalanmaz (güvenilir değil).

### D2b notları (dev, 2026-10-13)
- Pencere etiketi modelde `label: string | null` ("<Oda adı> · Pencere N", oda adı kullanıcının yazdığı biçimde, büyük harfe çevrilmeden; HTML'de kaçışlı). Tek basılan pencereli odada `null`. #143 teklif+föy yeniden üretildi (3 sayfa); sayfa 3 başı "Oda 6 · Pencere 2" ile başlıyor: `d2b-Teklif-143-p3.png`. Test §4/4(d) güncellendi.

### D1b notları (dev, 2026-10-13)
- Ayarlar: üstte `ShopInfoCard` (müşteri bilgi kartı deseni: 66 boyutlu baş harf kutusu `AVATAR_SIZE`, firma adı 23, adres, telefon, sağda Düzenle; kartın `children`'ı ayraçtan sonra kartın içinde çizilir), içinde `SettingsTabs` (docTab görseli: `surface-alt` zemin, `line-soft` kenar, seçili beyaz + teal yazı, yükseklik `TOUCH.buttonMin - 8` + iç boşlukla 52), altında seçili sekmenin içeriği (`PleatTypesCard` / `AllowanceCard`; ikisinin kök `flex-1`i yan yana düzenden kalma olduğu için kaldırıldı, başka değişiklik yok).
- Sekme listesi ve `resolveSettingsTab` saf: `settingsTabList.ts` (+ test). Dosya adı `settingsTabs.ts` DEĞİL: Windows'ta `SettingsTabs.tsx` ile büyük/küçük harf çakışması yaşanmasın diye.
- `/settings?tab=allowance` Kumaş Payı'nı açıyor (`perdeapp://settings?tab=allowance` ile emülatörde denendi); `?tab=shop` ve parametresiz Pile Türleri. Sekme durumu `useState`, saklanmıyor.
- `SETTINGS_STACK_BELOW` ve yan yana/alt alta mantığı kaldırıldı (tam genişlik tek sütun düzeninde gereksiz).
- Emülatör: geniş (2560x1600) Pile ve Kumaş sekmeleri, sekme değişimi, Düzenle → telefon değiştir → Kaydet → force-stop → yerinde ("419" göründü, sonra eski hâline getirildi), özet "Ayarlar'a Git" yolu (`?tab=shop`) varsayılan sekmeyle Ayarlar'ı açıyor. Dar: `wm size 1800x1600` ve `1500x1600` (taşma yok, adres iki satıra sarıyor, Düzenle sağda kalıyor); `wm size reset` ile geri alındı.

### D2b + D1b sonucu (PM denetimi, 2026-10-13, `9092506` + `0e1f929`)
tsc temiz, jest 917/917. D2b: `d2b-Imalat-Foyu-143-p3.png` sayfa başı "Oda 6 · Pencere 2", tek pencereli odada etiket yok. D1b: `d1b-wide-pleat.png` üstte firma kartı (YP kutusu, ad/adres/telefon, Düzenle), kart içinde "Pile Türleri | Kumaş Payı", altında içerik; `?tab=allowance` deep link, dar pencerede taşma yok. `SETTINGS_STACK_BELOW` kaldırıldı (kabul). Sırada PM cihaz doğrulaması §6.

### §6 cihaz doğrulaması (PM, 2026-10-13, SM-X210, release APK `5fb0e60`): 8/8
1. ✓ Kaldırmadan kurulum; Deniz ve Fiyat Test yerinde. Ayarlar: üstte boş firma kartı ("—"), kart içinde "Pile Türleri | Kumaş Payı", varsayılan Pile Türleri, sekme geçişi çalışıyor. Firma bilgisi girildi (Enter alanlar arasında geçiyor, geri tuşu kaydetmeden kapatıyor) → force-stop → yerinde, kutu "DP".
2. ✓ Kilitsiz Fiyat Test #6 özetinde belge düğmesi yok, "Belge için siparişi kilitleyin." var.
3. ✓ Kilitle (onay "2 ölçü eksik · 2 satırın fiyatı eksik") → firma adı boşken Müşteri Teklifi → "Firma adı eksik" / "Belgenin başlığı için Ayarlar'dan firma adını girin." → Ayarlar'a Git → Ayarlar, firma kartı üstte.
4. ✓ Müşteri Teklifi → Paylaş: paylaşım sayfası `Teklif-6.pdf` → Drive'a yüklendi. Paylaşımdan vazgeçmek uyarı üretmiyor, düğmeler geri geliyor. PDF (yazdırma yolundan İndirilenler'e kaydedilip çekildi) ölçüldü: tutar kutusu ekranla birebir 8.211 / −211 / 8.000 / 4.500 / 12.500 / 4.000 / 8.500 TL; "2 satırın fiyatı eksik; toplama dahil değil."; iki boş yükseklik kehribar `?`; Türkçe karakterler doğru; gömülü yazı tipleri Barlow Regular/SemiBold/Bold + Barlow Semi Condensed SemiBold/Bold.
5. ✓ İmalat Föyü: paylaşım `Imalat-Foyu-6.pdf`; PDF metninde "TL" 0 kez, teklifteki fiyat dizgelerinin hiçbiri yok (föyde görülen "300" tülün genişliği), satır sayısı 6 = 6.
6. ✓ Deneme siparişi #7 (Fiyat Test, 1 oda, 9 pencere × stor, kilitli): föy 2 sayfa, hiçbir pencere bloğu bölünmüyor, 2. sayfa "Oda 1 · Pencere 7" ile başlıyor (D2b).
7. ✓ Uçak modunda (ağ erişilemez doğrulandı) teklif üretildi, yazı tipleri gömülü, dosya internetliyle aynı boyut (52.823 B); föy paylaşımı `Imalat-Foyu-6.pdf` oluştu.
8. ✓ Yazdır → sistem yazdırma penceresi, A4, "PDF olarak kaydet" ile kayıt.
**Küçük gözlem (bloklamaz):** 9 pencereli föyde 4. pencerenin "Toplam ? cm" kehribar kutusunun alt kenarı rasterde hafif kırpık görünüyor; diğerlerinde yok, ölçüm 110 dpi raster. Gerçek ölçülü siparişte yeniden bakılır.
**Tablette kalan test izleri:** Fiyat Test #6 kilitli, #7 deneme siparişi (kilitli), İndirilenler'de `Document*.PDF` (4 dosya), Drive'da `Teklif-6.pdf`; firma bilgisi deneme değerleri ("Diamond Perde Dekorasyon", "Deneme Mah. …").
Geçti; push, arşiv.
