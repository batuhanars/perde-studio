# Panel sade görünüm: telefonda iş takibi (SD)

**Karar:** 2026-12-28, sahibi onayladı ve devretti. Telefonda panel sade açılır; iPhone ve Android aynı. Kural: **bilgi verir, küçük işleri halleder.** Tasarım referansı `design/telefon/takip-prototip.html` (düzen ve oranlar oradan; renk, yazı tipi ve bileşenler panelin kendisinden, iki tema). Çelişkide bu belge kazanır.

**Turlar:** SD1 bu belge (ekranlar). SD2 PDF dosyası paylaşma. SD3 Ana Ekrana Ekle + anlık bildirim. SD2 ve SD3 bu turda yapılmaz, hazırlığı da eklenmez.

## 1. Kapsam dışı
Yeni müşteri, randevu ekleme/düzenleme, ölçü, katalog, ayarlar, muhasebe, arşiv, yönetici paneli. İşi Tamamla / kilit aç / iptal / iskonto / kapora da sade görünümde yok. **2026-12-31:** iskonto, kapora, aksesuar ve iş notu sade görünümde de girilir. Sunucu, migration, `shared/` kuralları, `mobile/`, `landing/` değişmez. `shared/`'da yeni kural gerekirse dur, PM'e sor. Yeni paket yok.

## 2. Görünüm seçimi
- **Telefon** = ekranın kısa kenarı 600 px altı (`Math.min(screen.width, screen.height)`). Bilgisayarda pencere daraltmak sade görünümü açmaz; bilgisayar ve tablette hiçbir şey değişmez.
- Telefonda varsayılan sade. Seçim cihazda saklanır (`localStorage`, `panel-view`: `light` | `full`; okuma/yazma `try/catch`, bozuk değer = varsayılan). Çıkışta silinmez.
- Hesap menüsünde **"Tam Panel"**; tam panelde profil menüsünde, yalnız telefonda, **"Sade Görünüm"**. İkisi de ana sayfaya götürür.
- Firmasız yönetici her zaman tam panel görür.
- Karar tek yerde (`usePanelView` gibi bir composable); ekranlar `screen` okumaz.

## 3. Adresler ve yerleşim
- Mevcut adresler aynı kalır; aynı adres seçime göre sade ya da tam ekranı çizer: `/` (Bugün ↔ ana sayfa), `/orders/:id`, `/orders/:id/documents/:kind`. Böylece bildirim ve paylaşılan bağlantılar iki görünümde de çalışır.
- Yeni adresler: `/jobs`, `/notifications`, `/report`. Tam görünümde açılırsa `/jobs` → `/customers`, diğer ikisi → `/`.
- Hesap menüsünden açılan sayfalar (`account`, `packages` ve ödeme adımı, `payments`, `support*`) mevcut görünümleriyle, sade yerleşimin içinde açılır: üstte sayfa adı + geri, altta sekmeler. Bu sayfaların içeriği değişmez.
- Sade görünümde kalan adreslerden biri (katalog, müşteri, takvim …) doğrudan açılırsa tam yerleşimle çizilir; saklanan seçim değişmez.
- Sade yerleşim: içerik + altta dört sekme (Bugün, İşler, Bildirimler + okunmamış sayısı, Rapor). Belge ekranında sekme yok. `useLiveSignals` iki yerleşimde de tam bir kez kurulur. Yükseklik `dvh`; alt/üst güvenli alan (`env(safe-area-inset-*)`) hesaba katılır.
- Tam ve sade ekranların kodu ayrı parça olarak yüklenir; telefonda tam panelin ekranları indirilmez.

## 4. Ekranlar
Veri `useCompanyData` + mevcut `shared/` fonksiyonları. Para, sayım ve arama için yeni hesap yazılmaz. Bekleme `LoadingSkeleton`, hata `QueryState`.

**Bugün.** Başlık + gün + firma adı; sağ üstte hesap düğmesi (logo ya da baş harf). Sırayla:
1. Ana sayfadaki uyarılar aynen: pasif hesap, silme talebi, süre bitiyor / salt okunur, bekleyen ödeme, ilk müşteriye kadar `WelcomeSteps`.
2. Bugünün takvim kayıtları (`useCalendarEntries(bugün, bugün)`): saatliler saat sırasıyla, saatsizler sonra, yapılanlar soluk. Müşterili kayıtta ara düğmesi. Satıra dokununca alttan açılan pencere: tür, saat, not, müşteri adresi, Ara / WhatsApp / Yol Tarifi, müşterinin açık işleri (dokununca iş). Kayıt yoksa "Bugün randevu yok."
3. Yaklaşan Teslimler: `upcomingDeliveries` 14 gün. **Açık işler**; tarihi geçenler üstte "3 gün geçti". Altında mağazada olmayan ürün sayısı (`notInShopCount`). **Prototip burada yanlış: tamamlanmış işleri gösteriyor.**
4. Alacaklar: `receivables` toplamı ve en yüksek üç **iş**.

**İşler.** Arama (`searchArchive`, arşivli hariç, sonuç iş satırları, yeniden eskiye) + `CUSTOMER_STATUS_FILTERS` çipleri (iş durumuna göre, `matchesOrderStatus`). Satır: müşteri, iş no, tarih, `OrderStatusBadge`; tamamlanmışta kalan tutar ya da "Ödendi". Uzun listede sayfalama (`usePagedList`/`ListPager`). Aramada bellekte süzme, `useDeferredValue` karşılığı gecikme gerekiyorsa mevcut `useArchiveSearch` ne yapıyorsa o. Arama ve çip, işten geri dönünce korunur (adres sorgusu).

**İş.** Müşteri adı, iş no, tarih, durum. Sırayla:
1. Ara (`tel:`), WhatsApp (`whatsappUrl`), Yol Tarifi (`https://www.google.com/maps/search/?api=1&query=`). Telefonu ya da adresi olmayanda o düğme yok.
2. Para: `orderMoney`. Tutar hesaplanamıyorsa (eksik ölçü/fiyat) panelin bugünkü davranışı; uydurma sıfır yazılmaz. **Ödeme Ekle** → mevcut `OrderPaymentSheet`; ödemeler listesi, dokununca düzeltme. Kapora ve iskonto yalnız gösterilir. **Prototipteki "kalandan büyük olamaz" engeli yok:** kural panelde ne ise o.
3. Belgeler: Müşteri Teklifi, İmalat Föyü (yalnız kilitli işte, `documentsAvailable`; firma adı boşsa `ShopNameMissingNotice`). Değilse tek satır açıklama: "Teklif ve föy, iş tamamlanınca açılır." İmzalı sözleşme varsa Satış Sözleşmesi satırı da.
4. Teslim tarihi: göster, değiştir. `OrderHeaderEdit`teki kaydetme akışı ortak hale getirilir; kopyalanmaz.
5. Odalar ve ürünler: ad, ölçü, kumaş/model, `SupplyStatusMenu`. Aksesuarlar da listede.
6. İş notu varsa (salt okunur).
Bütün yazmalar mevcut tutuş yoluyla (`useOrderEdit`, tek örnek). Tutuş başkasındaysa `OrderEditHold` satırı görünür ve düğmeler pasif. Salt okunur abonelik, pasif hesap ve iptal işte yazma düğmeleri tam paneldeki kurallarla aynı davranır.

**Belge.** `DocumentPage` telefonda ekrana sığmış açılır, iki parmakla büyür, çift dokunma sığdırır/büyütür. Altta **Yazdır** ve **Gönder** (`DocumentSendMenu`). Tam paneldeki belge görünümü değişmez.

**Bildirimler.** `useNotifications` listesi, okundu işareti, "Tümünü Okundu Yap". Dokununca zildeki yere; takvim bildirimleri sade görünümde Bugün'e (`appointment_soon` ilgili kaydın penceresini açar). Yönlendirme zille ortak tek fonksiyon olur. "Bildirimleri Aç" kartı bu turda YOK.

**Rapor.** Bu Ay / Geçen Ay (`reportPresetRange`): satış, alınan ödeme, bugünkü alacak, açık iş. Son altı ay satış (`monthlySeries`), ödeme türleri (`buildReport`). chart.js yüklenmez, çubuklar HTML. "Ayrıntılı rapor tam panelde." notu.

**Hesap menüsü** (alttan açılır): ad, firma, Hesabım, Paketler, Ödemeler, Destek, tema, Tam Panel, Çıkış Yap.

## 5. Arayüz kuralları
Dokunma alanı en az 44 px, giriş yazısı en az 16 px (iPhone yakınlaştırmasın), 320 px'te yatay taşma yok. İç içe pencere en çok bir kat. Metin Türkçe, `locales`'ten; kod İngilizce. Her işlem bildirim gösterir. Android geri / iPhone kaydırma: pencere açıksa önce o kapanır, sayfa değişmez.

## 6. Kabul
- [ ] `npm run build`, `npm run lint` temiz; `mobile` jest ve tsc geçer (shared'a dokunulduysa)
- [ ] Mock veriyle 320, 360, 390 px, açık ve koyu: dört sekme, iş, iki belge, hesap menüsü, takvim penceresi; taşma ve konsol hatası yok
- [ ] Ödeme ekle/düzelt/sil, teslim tarihi, ürün durumu: kaydolur, Bugün ve Rapor'da yansır
- [ ] Tutuş başkasında, salt okunur, pasif, kilitli, iptal, eksik ölçülü, sıfır müşterili firma
- [ ] Tam Panel ↔ Sade Görünüm, yenilemeden sonra korunur; bildirim ve iş bağlantısı iki görünümde açılır
- [ ] Bilgisayarda 1440 ve 390 px daraltılmış pencere: önce/sonra görüntüsü aynı
- [ ] Telefonda ilk açılışta indirilen dosya boyutu önce/sonra yazılır
- [ ] PM denetimi, sahibinin telefonunda deneme

## 7. Çalışma kuralı
Dev push ETMEZ, canlı buluta bağlanmaz (mock mod), `.env*` dosyalarına dokunmaz. `mobile/` altındaki commit edilmemiş beş dosya PM'indir: commit etme, geri alma. Commit yalnız kendi dosyaları. Contract dışı ihtiyaçta dur, yaz.

## Ek: SD1b, Ürünler + Sipariş Föyü (2026-12-28, sahibinin telefon denemesinden sonraki isteği)

- Beşinci sekme **Ürünler** (`/supply`): tam paneldeki Ürün Takibi'nin sade yüzü; süzgeç, tek tek ve toplu işaretleme, Geri Al, markaya Sipariş Föyü (`/supply/sheet/:brandKey`). Listeyi yazdırma sade görünümde yok.
- İş sayfası, Belgeler: **Sipariş Föyü** satırı → marka seçimi → `/orders/:id/supplier-sheet/:brandKey`.
- Mantık ortak: `useSupplySelection`, `useSupplySheet`, `useOrderSupplierSheet`; sade belge kabuğu `LightDocument`.
- Pencereden sayfaya geçen kod önce `router.push`u bekler, sonra pencereyi kapatır (`useOverlayBack` kapanışta geri gider, geçişi iptal eder).

## Ek: SD2, gerçek PDF gönderme (2026-12-28)

- "Gönder" açılınca PDF cihazda üretilir (`panel/src/lib/documentPdf.ts`, `html2canvas-pro`); belge sunucuya gitmez. Sayfalar görüntüdür, yazı seçilemez; seçilebilir yazı için Yazdır durur.
- Sayfa bölme `shared/documents/pdfPages.ts` (belgenin `break-*` kurallarına uyar), dosya yazma `shared/documents/imagePdf.ts`.
- Dokunmatikte cihazın paylaşma ekranı açılır; yalnız dosya verilir, mesaj metni eklenmez. Paylaşma dokunuşun içinde çağrılmalı, bu yüzden dosya menü açılırken hazırlanır.
- Bilgisayarda PDF iner, WhatsApp sohbeti / e-posta açılır (`wa.me` dosya alamaz).
- Sipariş Föyü'nde "gönderildi mi?" sorusu paylaşınca gelir, vazgeçince gelmez.

## Ek: SD3, Ana Ekrana Ekle + anlık bildirim (2026-12-28)

- Yol: `notifications` tetiği → `pg_net` → `supabase/functions/push` → `push_claim` → Google/Apple/Mozilla. Zile düşen her bildirim, cihazı kayıtlı üyeye gider; yeni bildirim türü için ek iş yok. Gönderim hatası bildirimin oluşmasını engellemez.
- İmza anahtarını işlev ilk çağrıda üretir, `push_config`'te durur. Değişirse bütün cihazlar yeniden açmak zorunda kalır.
- Kurulum: `db push --remote` → `functions deploy push` → SQL Editor'da `select app.push_setup('https://<proje>.supabase.co/functions/v1/push')`. Kurulmadan panel bildirim düğmesini göstermez.
- Cihaz kaydı üyeye bağlı, en çok 10. Çıkış Yap cihazı bırakır. Kabul edilen adresler sabit listedir (`push_subscribe`).
- `sw.js` yalnız bildirim içindir: önbellek ve `fetch` dinleyicisi eklenmez (eski sürüm açılmasın).
- Bildirime basınca `/notice` okundu yapar ve zille aynı yere götürür (`notificationTarget`).
- iPhone/iPad'de bildirim yalnız ana ekrandan açılınca çalışır; ana ekran sürümünün oturumu Safari'den ayrıdır, bir kez giriş ister.

## Ek: Yeni İş + Hızlı Ölçü (2026-12-28, sahibi onayı)

§1'deki "yeni müşteri, ölçü, İşi Tamamla yok" kararı bu ekle değişti: tableti olmayan kullanıcı işi telefondan baştan sona girebilmeli. Çizim tuvali yok, form/liste biçimi. Örnek: `design/telefon/hizli-olcu-prototip.html` (sahibi onaylı). Kurallar ve hesap `shared/`dan, yeni kural yazılmaz. Her adım ayrı yayına çıkar.

1. **Yeni İş** (`/jobs/new`): müşteri ara/seç (onay sorulur) ya da ekle; müşteri ve iş tek yükte yazılır, tekrar denemede aynı kimlik ve numara gider. Düğme Bugün ve İşler başlığında, yalnız yazma yetkisi varken.
2. **Ölçü:** oda sekmeleri, pencere kartları, Duvar/Cam satırları, sol/sağ yükseklik, not; oda adını değiştirme ve silme; internet kesilince yazılan telefonda durur, bağlantı gelince gider. Kayıt yolu tam panelle aynı (`useMeasureEditor`, `keepOnDevice`); bekleyen taslak `lib/measureDrafts`, gönderen `usePendingMeasureSender`. Aynı ölçü o arada başka yerden değiştiyse kendiliğinden ezilmez, ekranda sorulur (`shared/sync/draftConflict`). Çıkış Yap bekleyeni siler, önce sorar. Yeni İş'ten sonra ölçü ekranı açılır.
3. **Perdeler:** kartta açılır kapanır liste, ürün sayfası (ölçü, kumaş/model, pile, fiyat, seçenekler), "diğerlerine de uygula". Mekanik üründe pencere ölçüsü öneridir, kendiliğinden yazılmaz. Ürün sayfası ve katalog aynı adreste sorgu ile açılır (`?product=`, `&catalog=1`), telefonun geri tuşu birer adım döner. "Uygula" işin bütün odalarını kapsar, tek Geri Al ile döner. Seçenek satırları (`OptionsRows`) ve ek kalem kartı (`LayerCalcCard`) tam panelle ortaktır; kurallar `shared/domain/quickProducts`.
4. **İşi Tamamla ve Teklifi Gönder:** eksik ölçü/fiyat varsa önce gösterilir. Liste `shared/domain/orderMissing`dan (sayılar `orderWarningText` ile aynı); satıra dokununca eksiğin yerine gidilir, dönüşte iş sayfası gelir. Tamamlanınca teklif sayfası açılır, gönderme oradadır. Telefonda bekleyen ölçü varken tamamlanmaz. Tamamlanmış işte "Düzenlemek için aç" sade görünümde de vardır. Firma verisi yazmaları ve düzenleme tutuşu isteği internet yokken beklemez, hemen hata verir (iki görünümde de).

### Müşteri sayfası ve iş silme (sahibi onayı, 2026-12-31)
`/customers` ve `/customers/:id` sade görünümde de kendi sayfasını açar (tam panel değişmedi). Kurallar telefon uygulamasıyla aynı: `ANDROID_TELEFON_CONTRACT.md` §9.
