# Sözleşme + İmza — Contract

**Tarih:** 2026-10-15 · **PM:** Opus · **Dev:** Sonnet
**Kaynaklar:** isterler §3 "Faz 3 — sözleşme + imza" (bu contract'la Faz 1'e çekildi) ve hukuki sınır notu, usta görüşmesi 2026-07-24 §5.3 ("müşterinin kaçma imkanı olmasın"), tasarım `design/dc/Perde Cikti Ekranlari.dc.html` bölümleri "SÖZLEŞME İÇERİĞİ", "İMZA MODALI", Ayarlar "Sözleşme Metni" (değerler oradan), `design/dc/BULGULAR.md` "Faz 3 uyarısı — sözleşme metni", tasarım promptu madde 6 (maddeler uydurma) ve 7 (satıcı imzası hazır basılı gelmez), `contracts/archive/PDF_BELGE_CONTRACT.md` (belge altyapısı, B-b … B-k), `contracts/archive/SIPARIS_KILIT_CONTRACT.md` (kilit).

**Sahibi kararları (2026-10-15):**
1. **İmza Faz 3'ten Faz 1'e, teslimden önceye çekildi.** Perdeci tableti imzalı sözleşmeyle birlikte alır. Web beklenmez; her şey tablette, internetsiz.
2. **Sözleşme metnini perdeci kendisi yazar**, tabletten, Ayarlar'da. Hukukçu süreci bizde değil. Uygulama **hazır madde getirmez** (tasarımdaki 5 madde uydurma, koda girmez).
3. **Satıcı da her seferinde imzalar.** Kaydedilmiş/hazır basılı satıcı imzası yok.
4. Web panel gelince metin ayarı orada da olacak (Faz 2); bu tur yalnız tablet.

**PM kararları (sahibine sunuldu; itiraz ederse değişir):** S-c madde listesi (tek büyük metin kutusu değil) · S-f sözleşme imzalandığı anki haliyle dondurulur · S-g imzalı siparişi düzenlemeye açmak imzaları siler · S-j sözleşme PDF'ine Müşteri Teklifi ek olarak girer.

Üç tur: **C1** sözleşme metni (Ayarlar) → **C2** sözleşme ekranı + imza → **C3** imzalı PDF. Her turda `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor · emülatörde denendi. **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru; ham kontrol karakteri yazma.

---

## 1. Bu iş ne, ne değil
**Var:** Ayarlar'da "Sözleşme Metni" sekmesi (madde ekle / düzenle / sil) · kilitli siparişte "Sözleşme" düğmesi → sözleşme ekranı · müşteri ve satıcı imzası (parmak ya da kalem, tam ekran imza alanı) · imzalı sözleşme PDF'i (Paylaş + Yazdır).
**Yok:** varsayılan/örnek madde · madde sırasını değiştirme (sürükle) · `{teslim_tarihi}` gibi yer tutucuların çalışması (S-c) · vergi dairesi / vergi no (veri yok, alan uydurulmaz) · personel adı (personel yok; satıcı = firma) · mail gönderimi (Faz 2) · parmak izi / biyometri · nitelikli e-imza · imza zaman damgası sunucusu.

## 2. Kararlar: KİLİTLİ

**S-a. Hukuki dil (bütün turlar).** Arayüzde, belgede, kodda ve yorumlarda "yasal olarak bağlar", "e-imza", "elektronik imza", "noter" gibi ifade **yok**. Ekrandaki ad yalnız **"İmza"** / **"Müşteri İmzası"** / **"Satıcı İmzası"**. (Isterler: tablette atılan imza nitelikli elektronik imza değildir; delil değeri vardır, kesin bağlayıcılık vermez.)

**S-b. Biyometri yok.** İmzadan **yalnız çizginin şekli** saklanır: nokta koordinatları. Zaman, hız, basınç, kalem eğimi **toplanmaz ve saklanmaz** (KVKK: dinamik imza verisi biyometriye kayar). Testle sabitlenir (S-i).

**S-c. Sözleşme metni = madde listesi (C1).** Perdeci uzun bir metni tablette tek kutuda düzeltmekte zorlanır; madde madde yazmak ve tek maddeyi düzeltmek kolaydır. Tasarım da madde listesi çiziyor.
- Veri: `ContractClause { id, sortIndex, text }`. `text` kırpılır; **boş madde saklanmaz** (Kaydet boşta pasif). Madde metni çok satırlı olabilir.
- Numara **saklanmaz**, sıradan türer (1., 2., …). Silinen maddeden sonrakiler kayar.
- Yeni madde sona eklenir. **Sıra değiştirme bu turda yok** (tasarımdaki sürükleme tutamacı çizilmez). İhtiyaç perdeciden gelirse ayrı tur.
- Silme `archived_at` ile (pile türleriyle aynı desen; Faz 2 senkronu için). Silme onaylı `Alert`.
- Metin **düz metin** saklanır. Yer tutucu (`{musteri_adi}` vb.) **çalışmaz**; perdeci süslü parantez yazarsa olduğu gibi basılır. Model buna kapalı değil: ileride çözümleme eklenirse düz metin geriye uyumludur.
- Store: `catalogStore`'a `contractClauses` + `addContractClause(text)`, `updateContractClause(id, text)`, `removeContractClause(id)` (pile türlerinin yazıldığı yolla; kalıcı yazım store farkından).

**S-d. Ayarlar sekmesi (C1).** `SETTINGS_TABS`'e üçüncü eleman **`{ id: 'contract', label: 'Sözleşme Metni' }`**. `/settings?tab=contract` bu sekmeyi açar.
- Kart (`ContractClausesCard.tsx`, `PleatTypesCard` deseniyle): başlık "SÖZLEŞME METNİ", sağda soluk "Sözleşme belgesinde bu maddeler basılır". Her madde satırı: teal numara (Barlow Semi Condensed), metin (tamamı, kısaltılmaz), kalem (düzenle) ve çöp (sil) kutuları. Altta kesikli **"+ Madde Ekle"**. Değerler dc.html "Sözleşme Metni" kartından.
- Madde yokken liste yerine soluk tek satır: **"Henüz madde yok. Sözleşmede basılacak maddeleri buraya ekleyin."**
- Ekle/Düzenle: mevcut `FormModal`, tek **çok satırlı** alan (etiket "Madde N"), Enter satır ekler, Kaydet/Vazgeç. Uzun metin için alan yeterince yüksek (dev mevcut not formunun ölçüsünü kullanır).
- Uyarı şeridi (tasarımdaki "Örnek metin…") **çizilmez**: örnek metin yok.

**S-e. Sözleşme ekranı (C2).** Rota `app/orders/[id]/contract.tsx`, ekran `src/screens/contract/ContractScreen.tsx`. Uygulama içi belge önizlemesi (PDF_BELGE kararı 2'deki "önizleme yok" kuralı **bu ekran için kalkar**: müşteri imzaladığını görmeden imzalamaz). RN ile çizilir, WebView yok.
- **Giriş:** Sipariş Özeti'nde kilitliyken `DocumentButtons`'a üçüncü düğme **"Sözleşme"** (aynı stil; menü açmaz, ekrana gider). Kilitsizken çizilmez (bugünkü "Belge için siparişi kilitleyin." metni kapsar).
- **Ön koşullar (düğmeye basınca, ekrana gitmeden):** firma adı boşsa PDF_BELGE B-f uyarısı aynen. Madde yoksa `Alert` **"Sözleşme metni eksik"** / **"Sözleşmede basılacak maddeleri Ayarlar'dan ekleyin."** / "Vazgeç" · **"Ayarlar'a Git"** (`/settings?tab=contract`). Sözleşme zaten imzalıysa (S-f) madde kontrolü yapılmaz.
- **Düzen:** solda belge (kaydırılır), sağda panel; dar ekranda panel belgenin altına iner (mevcut özet eşiği deseniyle, piksel sabiti yok). Üst çubuk: geri + "Sözleşme · #N".
- **Belge içeriği** (dc.html "SÖZLEŞME İÇERİĞİ" sırası): başlık "SATIŞ SÖZLEŞMESİ" + sipariş no + tarih · **Satıcı** kutusu (firma adı, adres, telefon; boş satır yok) ve **Alıcı** kutusu (müşteri adı, adres, telefon) yan yana · **Sipariş Özeti** satırları: "Sipariş kapsamı" (N oda · N pencere, özetteki sayımla aynı), "Perde türleri" (siparişte geçen ürün tiplerinin etiketleri, `productLayerLabels` sırasıyla, tekrar yok), "Aksesuar" (kalem sayısı "N kalem"; kalem yoksa satır yok), "Teslim tarihi" (`formatDeliveryDate`, boş "—") · **Tutar / Kapora / Kalan** üç kutu (`orderMoney`'den: Genel Toplam, Alınan Kapora, Kalan; `null` "—"; Kalan vurgulu) · **Maddeler** (numaralı) · kesikli ayraç, **"Ölçüler yerinde alınmış ve taraflarca teyit edilmiştir."** · iki imza kutusu: solda **Satıcı**, sağda **Alıcı**.
- İmza kutusu boşken kesikli zemin + "İmzalamak için dokun"; imzalıyken imza çizimi. Altında etiket: "Satıcı · <firma adı>" / "Alıcı · <müşteri adı>"; imzalıysa sonuna " · imzalandı GG.AA.YYYY SS:DD".
- **Sağ panel:** "İMZA" başlığı, durum kutusu (**"İmza bekleniyor"** kehribar · **"Müşteri imzaladı, satıcı imzası bekleniyor"** / tersi · **"İmzalandı · GG.AA.YYYY SS:DD"** yeşil, son imzanın zamanı), "Müşteri İmzası Al" ve "Satıcı İmzası Al" düğmeleri (imzalı olanın düğmesi **"Müşteri İmzasını Yenile"** / "Satıcı İmzasını Yenile" olur), iki imza da varsa altta **"Paylaş"** ve **"Yazdır"** (C3; C2'de çizilmez).

**S-f. Dondurma: sözleşme imzalandığı haliyle kalır (C2).** İmzalı belge, imza anında ekranda görünenin aynısı olmalı; sonradan değişen ayar ya da kapora imzalı belgeyi değiştirmemeli.
- **İlk imza atıldığında** (müşteri ya da satıcı, hangisi önce) belgenin görünüm modeli (S-e içeriği + C3'teki teklif eki) JSON olarak **anlık görüntü** alınır ve saklanır. O andan sonra ekran ve PDF **bu görüntüden** çizilir.
- İmza yokken ekran canlı veriden çizilir (madde, firma bilgisi, kapora değişince ekran güncellenir).
- Kilitliyken kapora ve teslim tarihi hâlâ yazılabilir (L-b); imzalı sözleşmede **imza anındaki değerler** kalır. Sipariş Özeti bundan etkilenmez.
- İmza yenilemek görüntüyü **yenilemez** (diğer imza o görüntüye atılmıştır). İki imza da silinirse (S-g) görüntü de silinir.

**S-g. Kilit açma imzayı siler (C2).** İmzalı siparişin ölçü/fiyatı değişirse imzalı belge yalan olur.
- Sözleşmesinde en az bir imza olan siparişte `confirmUnlockOrder` metni değişir: başlık "Sipariş düzenlemeye açılsın mı?", metin **"Bu siparişin imzalı sözleşmesi var. Düzenlemeye açarsanız imzalar silinir; yeniden kilitleyip yeniden imzalatmanız gerekir."**, düğme **"İmzaları Sil ve Aç"** (yıkıcı stil).
- Store'da `unlockOrder` sözleşme kaydını (görüntü + imzalar) **aynı yazımda** siler. Kilit açılıp sözleşme kalan bir ara durum yok.
- Sipariş arşivlenince sözleşme kaydı yerinde kalır (arşiv ≠ silme); sipariş gerçekten silinirse kayıt da gider (odalar gibi diğer alt tablolar nasıl siliniyorsa öyle; şemada `ON DELETE CASCADE` yok, silme store farkından).

**S-h. İmza alanı (C2).** `src/screens/contract/components/SignaturePad.tsx` (Skia tuval + RN dokunma katmanı; ölçü tuvalindeki ayrımla aynı; **yeni paket yok**, `PanResponder` yeter). Kalem (Apple Pencil) dokunma olarak gelir, ayrım yapılmaz.
- Tam ekran modal (dc.html "İMZA MODALI"): başlık **"Müşteri İmzası"** / **"Satıcı İmzası"**, altında soluk "<ad> · Sipariş #N · <Genel Toplam> · Ölçüler teyit edilmiştir." (Genel Toplam yoksa o parça yazılmaz), sağ üstte kapat. Geniş beyaz alan, altında ince taban çizgisi ve soluk **"Parmağınızla ya da kalemle imzalayın"**. Altta solda **"Temizle"**, sağda "Vazgeç" ve **"Onayla"** (teal).
- Boş alanda "Onayla" pasif. **Çok kısa çizgi** (toplam uzunluk alan genişliğinin %10'undan az) imza sayılmaz: Onayla pasif kalır (yanlış dokunma). Eşik `src/domain/signature.ts`'te adlı sabit.
- Çizgi akıcı olmalı: hareket başına bütün ağacı yeniden render eden `setState` yok; dev emülatörde hızlı imzada kopukluk olmadığını doğrular, yöntemi notlara yazar.
- Ekran yatayda kalır; modal dar ekranda alanı oranla küçültür (piksel sabiti yok).

**S-i. İmza verisi (C2).** `src/domain/signature.ts` (saf):
- `Signature { width, height, strokes: number[][] }`: alanın imza anındaki boyutu + her çizgi için düz `[x0, y0, x1, y1, …]` (alan koordinatında, 1 ondalık yuvarlanmış). **Başka alan yok** (S-b).
- `signatureToSvgPath(sig)`: tek `d` dizgesi (M/L). Ekran (Skia `Path.MakeFromSVGString`) ve PDF aynı fonksiyonu kullanır; ikinci çizim kodu yazılmaz.
- `isSignatureValid(sig)`: S-h eşiği.
- Görünür kutuya sığdırma `viewBox` ile (en-boy oranı korunur), yeniden örnekleme yok.

**S-j. Sözleşme PDF'i (C3).** Yalnız **iki imza da varken**.
- Sayfa 1: S-e belgesi (anlık görüntüden), imzalar satır içi SVG (`signatureToSvgPath`, siyah, `stroke-linecap: round`). İmza etiketlerinde imza zamanı.
- Ardından **"EK: SİPARİŞ DETAYI"** başlığıyla Müşteri Teklifi'nin oda/pencere/çizim/ürün tablosu ve tutar kutusu. **Yeni şablon yazılmaz:** mevcut `renderDocumentHtml`'in gövde parçası yeniden kullanılır (gerekirse başlık hariç gövdeyi üreten parça dışarı alınır; teklif çıktısı değişmez, mevcut testler geçer). Ek, imza anındaki teklif modelinden çizilir (S-f görüntüsünde saklanır).
- Ölçüler ekte olduğu için "Ölçüler … teyit edilmiştir" cümlesi gerçek bir şeye dayanır; sözleşme ölçüsüz basılmaz.
- Her sayfanın altında küçük soluk satır: **"Sipariş #N · Satış Sözleşmesi"** (sayfa numarası değil; B-i'deki gerekçe aynen). Dev Android'de tutarsızsa yalnız son sayfaya basar, notlara yazar.
- Paylaş / Yazdır: PDF_BELGE B-c aynen (dosya adı **`Sozlesme-<no>.pdf`**, "Hazırlanıyor…", hata metinleri, iptal hata değildir). Gömülü yazı tipi (B-g), dış URL yok, `escapeHtml` bütün kullanıcı metninde (**maddeler dahil**; madde içindeki satır sonu `<br>` olur).

**S-k. Mimari ve dosyalar.**
- `src/domain/contract.ts` (saf): `buildContractDocument(input)` → `ContractDocument` görünüm modeli (S-e). Teklif eki için mevcut `buildOrderDocument(input, 'quote')`.
- `src/domain/signature.ts` (saf): S-i.
- `src/documents/renderContractHtml.ts` (saf), `exportDocument.ts`'e sözleşme için paylaş/yazdır (mevcut fonksiyonlar genelleşir; kopya yazılmaz).
- `src/screens/contract/` (ekran + `components/`), `src/screens/settings/ContractClausesCard.tsx` (+ form kutusu).
- `OrderSummaryScreen.tsx` başındaki yorumda "PDF/Sözleşme düğmeleri YOK (F1-9)" eskidi; C2'de güncellenir.
- Store: maddeler `catalogStore`'da (S-c). Sözleşme kaydı siparişe bağlı: `Order.contract: OrderContract | null` (`measurementStore`), eylemler `signContract(orderId, role, signature)` (kilitli sipariş şart; ilk imzada görüntüyü alır) ve S-g'nin `unlockOrder` değişikliği. Kilit koruması: imza **yalnız kilitli** siparişe atılır; kilitsizde no-op.

## 3. Şema
**C1: migration v7**
```sql
CREATE TABLE contract_clauses (
  id TEXT PRIMARY KEY,
  sort_index INTEGER NOT NULL,
  text TEXT NOT NULL,
  archived_at TEXT
);
```
**C2: migration v8**
```sql
CREATE TABLE order_contracts (
  order_id TEXT PRIMARY KEY REFERENCES orders(id),
  snapshot TEXT NOT NULL,
  customer_signature TEXT,
  customer_signed_at TEXT,
  seller_signature TEXT,
  seller_signed_at TEXT
);
```
İmza ve zamanı çift olarak ya ikisi dolu ya ikisi `NULL` (store garanti eder, testle). `snapshot` S-f JSON'u, imza sütunları S-i JSON'u. `rows.ts`, `loadAll`, persister farkı, yedek: yeni tablolar. Eski sürüm yedeği (v6/v7) yeni sürüme açılır, tablolar boş. `defaultShopSettings` değişmez. FK mevcut tablolardaki gibi `REFERENCES` ile, cascade yok (S-g).

## 4. Testler (zorunlu)
**C1**
1. Migration v6 → v7 ve v1 → v7: mevcut veri yerinde, `contract_clauses` boş.
2. Madde eylemleri: kırpma, boş metin saklanmaz/güncellenmez, sona ekleme, silince `archived_at` ve numaraların kayması, kalıcı yazım, yedek round-trip.
3. `resolveSettingsTab('contract')` → `contract`.

**C2**
4. Migration v7 → v8 ve v1 → v8.
5. `signContract`: kilitsiz siparişte no-op; ilk imzada görüntü alınır; ikinci imza ve imza yenileme görüntüyü değiştirmez; görüntü alındıktan sonra madde/firma/kapora değişince görüntü aynı kalır.
6. `unlockOrder` imzalı siparişte sözleşme kaydını aynı yazımda siler; imzasız siparişte davranış değişmez (mevcut kilit testleri geçer).
7. `buildContractDocument`: perde türleri tekrarsız ve sıralı; aksesuar satırı yalnız kalem varken; tutar/kapora/kalan `orderMoney` ile aynı; boş alanlar "—".
8. `signature.ts`: SVG yolu doğru; kısa çizgi geçersiz; **`Signature` nesnesinde `width`, `height`, `strokes` dışında anahtar yok** (S-b).
9. Kalıcılık: imza ve görüntü force-stop sonrası yerinde; yedek round-trip.

**C3**
10. `renderContractHtml`: maddeler numaralı ve kaçışlı (`<b>&"` madde metni kaçışlı, satır sonu `<br>`); imza SVG'si iki kez; ek bölümünde teklif tablosu var; HTML'de `fonts.googleapis`, `<link`, `src="http` yok; S-a'daki yasak ifadeler HTML'de yok.
11. Teklif çıktısı gövde parçası dışarı alındıktan sonra değişmez (mevcut belge testleri geçer).

## 5. Turlar

### Tur C1: Sözleşme metni
§3 v7 · S-c · S-d · testler 1–3. Emülatör: Ayarlar'da üç sekme; "Sözleşme Metni" boş durum metni; üç madde ekle (biri çok satırlı) → numaralı liste; ortadakini sil (onaylı) → numaralar kayar; düzenle → kaydet; force-stop → yerinde; dar pencere taşmıyor. Ekran görüntüleri scratchpad'e `cs-` önekiyle.

### Tur C2: Sözleşme ekranı + imza
§3 v8 · S-a, S-b, S-e … S-i, S-k · testler 4–9. Emülatör: kilitsiz siparişte Sözleşme düğmesi yok; madde yokken uyarı + Ayarlar'a Git sekmeyi açıyor; kilitli siparişte ekran açılıyor, içerik doğru; müşteri imzası (fareyle) → kutuda görünüyor, durum metni değişiyor; çok kısa çizgide Onayla pasif; satıcı imzası → "İmzalandı"; Ayarlar'da madde değiştir → imzalı ekranda eski madde; kapora değiştir → imzalı ekranda eski kapora; force-stop → imzalar yerinde; kilit aç → yeni uyarı metni → imzalar gitti, yeniden kilitle → boş imza kutuları ve güncel madde.

### Tur C3: İmzalı PDF
S-j · testler 10–11. Emülatör: iki imza yokken Paylaş/Yazdır yok; varken Paylaş → `Sozlesme-<no>.pdf` (`adb pull`, sayfa sayısı + metin dev notlarına); Yazdır → sistem penceresi; uçak modunda üretim çalışıyor; teklif ve föy PDF'leri değişmemiş.

## 6. PM cihaz doğrulaması (SM-X210, release APK, C3'ten sonra tek seferde)
1. Kaldırmadan kurulum; mevcut veri yerinde (v6 → v8).
2. Ayarlar → Sözleşme Metni: 3 madde gir, birini düzelt, birini sil; force-stop → yerinde.
3. Kilitli bir siparişte Sözleşme → içerik (taraflar, kapsam, tutar/kapora/kalan, maddeler) doğru.
4. **Parmakla** müşteri ve satıcı imzası: çizgi kopuksuz, imza kutuda okunur. Kalemle de (tabletin kalemi varsa).
5. Kapora değiştir → imzalı sözleşmede eski kapora. Kilit aç → uyarı → imzalar silindi.
6. Yeniden kilitle + imzala → Paylaş: PDF'te iki imza, maddeler, ek sipariş detayı; WhatsApp'a gönderilebiliyor. Yazdır penceresi açılıyor.
7. Uçak modunda 6 tekrar.

## 7. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

### Notlar (dev, C1)
- **Karar gerektiren açık soru yok.** Contract dışına çıkılmadı.
- Yorum: `FormModal`da "Vazgeç" düğmesi yok (yalnız sağ üst kapat + Kaydet); S-d "Kaydet/Vazgeç" derken mevcut kutunun kapatma düğmesi kullanıldı, `FormModal`a dokunulmadı.
- Silme onayı metni dev'in: başlık "Madde silinsin mi?", "Madde N sözleşme metninden kalkar. Sonraki maddelerin numarası kayar." Düğmeler Vazgeç / Sil (contract metin vermiyordu).
- `SettingsTabs` çubuğuna `flex-wrap` eklendi: üçüncü sekmeyle ~840 dp genişlikte (1200x1600 emülatör) çubuk kart dışına taşıyordu; artık ikinci satıra iniyor. Başka değişiklik yok.
- Migration v7'de `firm_id`, `updated_at`, `deleted` kolonları da var (mevcut tabloların sync kolonları, `applyRowOps` bunları yazar); §3'teki SQL'e bu üç kolon eklendi. `deleted` yalnız altyapı, silme yine `archived_at`.
- Eski testlerdeki sabit sürüm numaraları (6) 7'ye çıkarıldı (migrationV3-V6, backup, migrations testleri); önceki turlardaki desen.
- Emülatörde mevcut dev APK'da `ExpoPrint` native modülü yoktu (eski derleme); `npx expo run:android --device Perde_Tablet` ile yalnız emülatöre yeniden kuruldu. Fiziksel tablete dokunulmadı.

### Notlar (dev, C2)
- **Açık soru yok.** Aşağıdakiler contract'ın belirsiz bıraktığı noktalarda dev'in aldığı küçük yorumlar; itiraz varsa değişir.
- **v8 şeması (sapma):** `order_contracts`'ta genel satır yazıcısı (`applyRowOps`: `ON CONFLICT(id)`, tombstone `WHERE id = ?`) `id` kolonu ister. PK'yi `id` yaptım (= sipariş kimliği) ve `order_id`'yi `NOT NULL UNIQUE REFERENCES orders(id)` olarak ayrıca tuttum; C1'deki gibi `firm_id`, `updated_at`, `deleted` da var. Kilit açılınca satır tombstone olur, yeniden imzada aynı `id` ile diriltilir. Cascade yok.
- **Görüntü JSON şekli:** `{ document: ContractDocument, quote: QuoteDocument }`. `quote` = `buildOrderDocument(input, 'quote')`, C3 ekinde kullanılacak; C2 ekranı yalnız `document`'i çiziyor. Görüntü ilk imzada alınır, `signContract(orderId, role, signature, snapshot, at)` mevcut kayıt varsa verilen `snapshot`'ı yok sayar.
- **Perde türleri satırı:** "`productLayerLabels` sırasıyla" ifadesini "ürün tipi başına tek etiket, `PRODUCT_TYPES` sırası (Tül, Fon, Güneşlik, Stor, Jaluzi, Plise)" diye okudum (`orderSummary` ile aynı kural; "Stor 1/Stor 2" gibi numaralı etiketler tekrarsız listeye uymaz). Ürün yoksa "—".
- **Tutar kutusu = Genel Toplam** (`orderMoney().grandTotal`); kapora `null` ise "—", Kalan `orderMoney().remaining`. İmza modalı alt başlığında toplam, yalnız 0 TL değilse yazılır (hiç fiyat girilmemiş siparişte parça düşer).
- **Panel renkleri:** "İmza bekleniyor" ve tek taraf imzalı durumlar kehribar, "İmzalandı" yeşil.
- **Sözleşme düğmesi** `DocumentButtons` içinde, firma adı boşsa Teklif/Föy ile aynı B-f uyarısını verir (ortak `requireShopName`); imzalı sözleşmede madde kontrolü atlanır. Rota kilitsiz siparişte Sipariş Özeti'ne yönlendirir (savunma).
- **S-g metni** `confirmUnlockOrder` içinde tek yerde (Özet kartı, Özet şeridi ve ölçü ekranı şeridi aynı fonksiyonu çağırıyor; Özet'te kart ve şerit emülatörde doğrulandı, ölçü şeridi aynı fonksiyon).
- **S-h akıcılık yöntemi:** `PanResponder` çocuksuz bir dokunma katmanında; noktalar `InkModel` içinde bir diziye ve Skia `SkPath`'ine yazılır (hareket başına React durumu yok). Yalnız `InkSurface` (tek `<Canvas>`) `requestAnimationFrame` ile kare başına bir kez yeniden çizilir; modal, düğmeler ve ekran hareket sırasında yeniden render edilmez. "Onayla" geçerliliği eşik geçilince bir kez `setState` ile değişir. Emülatörde `adb shell input motionevent DOWN/MOVE/UP` ile 60 noktalı hızlı çizgi (tek `adb shell` çağrısında) kopuksuz çizildi, eksik segment ya da gecikmeli kalma görülmedi (parmakla gerçek hız PM cihaz doğrulamasında, §6 madde 4). Çizgi poligon (M/L) olduğu için sık noktalı gerçek dokunuşta pürüzsüz, seyrek (emülasyonda 22 px aralık) noktada köşeli görünür; yumuşatma (eğri) eklenmedi, yeniden örnekleme yok (S-i).
- **Android dev menüsü tuzağı:** emülatörde `adb shell input text` ile hızlı "r" yazınca React Native geliştirici menüsünün çift-R kısayolu uygulamayı yeniden yükledi; yalnız test aracı etkisi, uygulama hatası değil.
- **Emülatör verisi:** sipariş, müşteri ve firma bilgisini UI'dan kurmak yerine bir Node testiyle üretilmiş SQLite dosyasını (`run-as` ile `files/SQLite/perde.db`) emülatöre kopyaladım; uygulama normal migration yoluyla açıldı.
- **Doğrulanan emülatör adımları:** kilitsiz siparişte Sözleşme düğmesi yok; madde yokken "Sözleşme metni eksik" uyarısı + "Ayarlar'a Git" Sözleşme Metni sekmesini açıyor; kilitli siparişte ekran içeriği doğru; çok kısa çizgide Onayla pasif; müşteri imzası kutuda çizildi, durum "Müşteri imzaladı, satıcı imzası bekleniyor"; satıcı imzası sonrası "İmzalandı · GG.AA.YYYY SS:DD"; madde değişti (Ayarlar) ve kapora 3.000 -> 5.000 yapıldı, imzalı ekranda eski madde ve eski kapora kaldı; force-stop sonrası imzalar yerinde; kilit aç -> yeni uyarı metni -> imzalar silindi, yeniden kilitle -> boş kutular, güncel madde ve güncel kapora; 1200x1600 dar pencerede panel belgenin altına iniyor.

### Notlar (dev, C3)
- **Açık soru yok.** Gövde dışarı alma: `renderDocumentHtml.ts`'te `DOCUMENT_CSS`, `brandHeaderHtml(header)` ve `documentBodyHtml(doc)` dışa açıldı; `renderDocumentHtml` artık bunların birleşimi (`<head>` + başlık şeridi + gövde). Teklif ve föy HTML'i bayt bayt aynı kaldı: mevcut belge testleri değişmeden geçti, ayrıca test 11 `renderDocumentHtml === ... + documentBodyHtml` ilişkisini sabitliyor.
- **Sözleşme PDF'i** `src/documents/renderContractHtml.ts`: sayfa 1 sözleşme (aynı başlık şeridi, taraflar, özet, Tutar/Kapora/Kalan, numaralı maddeler, teyit cümlesi, iki imza kutusu), `break-before: page` ile "EK: SİPARİŞ DETAYI" ve `documentBodyHtml(snapshot.quote)`. Her şey kayıttaki görüntüden çizilir, canlı veriden değil.
- **İmza SVG'si:** `signatureToSvgPath` (ekranla aynı yol), kayıtlı alan boyutu `viewBox`, `preserveAspectRatio="xMidYMid meet"`, siyah, yuvarlak uç. Çizgi kalınlığı imza genişliğinin %0,6'sı (`SIGNATURE_STROKE_RATIO`): kutuya sığdırılınca ~1,5 pt görünür. SVG'de `xmlns` yok (satır içi HTML'de gerekmiyor; "belgede `http://` yok" invariantı korunsun diye).
- **Altbilgi:** `position: fixed; bottom: 0` ile "Sipariş #N · Satış Sözleşmesi"; Android `expo-print` çıktısında HER sayfada göründü (2 sayfalı PDF'te ikisinde de, `adb pull` + PyMuPDF metin çıkarımı ve yazdır önizlemesiyle doğrulandı), yalnız-son-sayfa durumu oluşmadı.
- **Dışa aktarım genelleşmesi:** `exportDocument.ts` içinde belgeye özgü olmayan iki işlem (`sharePdf`, `printHtml`) ortak; `shareOrderDocument/printOrderDocument` imzaları değişmedi, `shareContractDocument/printContractDocument` eklendi (`Sozlesme-<no>.pdf`, paylaşım başlığı "Satış Sözleşmesi"). Hata/çift üretim mantığı iki yerde tekrarlanmasın diye `src/components/shared/useExportRunner.ts` çıkarıldı (Teklif/Föy düğmeleri `DocumentButtons` ve sözleşme paneli kullanıyor; davranış aynı).
- **Panel:** Paylaş / Yazdır yalnız iki imza da varken (`isContractComplete`) çiziliyor; hazırlanırken ikisi de pasif, basılanın metni "Hazırlanıyor…". Paylaşım sayfası kapanana kadar "Hazırlanıyor…" kalıyor (Teklif/Föy düğmeleriyle aynı mevcut davranış).
- **Emülatör (uçak modu açık, `cmd connectivity airplane-mode enable`):** Paylaş -> sistem paylaşım sayfası `Sozlesme-142.pdf`; `adb exec-out run-as ... cat cache/Sozlesme-142.pdf` ile alındı (62.928 bayt). PyMuPDF: **2 sayfa** (A4, 595x841); sayfa 1 metni: firma + "SATIŞ SÖZLEŞMESİ" + taraflar + özet (1 oda · 1 pencere, Tül, Stor, 1 kalem, 05.11.2026) + Tutar 7.637 TL / Kapora 5.000 TL / Kalan 2.637 TL + madde 1 + teyit cümlesi + iki imza etiketi (imzalandı 15.10.2026 11:50); sayfa 2 "EK: SİPARİŞ DETAYI" (müşteri, Salon 7.237 TL, tül/stor satırları, aksesuar, tutar kutusu); iki sayfada da altbilgi. Sayfa görüntüleri: `cs3-p1.png`, `cs3-p2.png` (iki imza kutuda, çizim kopuksuz). Yazdır -> sistem yazdırma penceresi, 2 sayfalık önizleme (`cs3-05-print.png`). Teklif ve föy hâlâ üretiliyor (`Teklif-142.pdf` ve `Imalat-Foyu-142.pdf`, her biri 1 sayfa, aynı uçak modunda).
- Yazı tipi: gömülü Barlow ailesi PDF'te doğru basılıyor (başlık, rakamlar); dış URL yok.

### PM denetimi + §6 cihaz doğrulaması (2026-10-15, C1 `9d51da6` · C2 `da773b8` `3e50c2d` · C3 `5f0e8ce`, SM-X210 release APK): 7/7
tsc temiz, jest 1203/1203 (C1 öncesi 1120). Emülatör görüntüleri `cs-`, `cs2-`, `cs3-` (scratchpad).
1–7 ✓ sahibi tablette parmakla geçti (veri yerinde, madde ekle/düzelt/sil + yeniden açılış, sözleşme içeriği, iki imza, kapora dondurma, kilit açınca imza silme, Paylaş/Yazdır, uçak modu).
PM ayrıca (`pm-02`, `pm-03`): sipariş #4 sözleşme ekranında gerçek parmak imzaları kopuksuz ve yumuşak (emülatördeki köşelilik seyrek noktadandı); **uçak modunda** Yazdır → 2 sayfa: sayfa 1 taraflar/özet/maddeler/iki imza, sayfa 2 "EK: SİPARİŞ DETAYI" (çizim, tablo, tutar kutusu), iki sayfada altbilgi.
**Gözlemler (iş açmaz):** (a) eksik ölçülü/eksik fiyatlı sipariş de imzalanabiliyor (kilit zaten "Yine de Kilitle" ile uyarıyor; ekte kehribar `?` ve "N satırın fiyatı eksik" görünür, belge dürüst). Perdeci kullanımında sorun çıkarsa imza öncesi ikinci uyarı ayrı tur. (b) Android `Alert` düğmeleri büyük harfe çevirirken "Sil" → "SIL" (platform, bütün uyarılarda; iPad'de yok).
Geçti; push, arşiv.
