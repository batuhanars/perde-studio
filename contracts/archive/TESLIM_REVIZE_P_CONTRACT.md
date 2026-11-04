# Teslim Revize P: Belge, Sözleşme ve İmzalı Düzenleme — Contract

**Tarih:** 2026-11-04 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize N. **Migration v16** (tek migration, üç işin alanları birlikte). Kod `mobile/` altında. Tablette gerçek veri var: migration veriyi korur, eski yedek açılır.

Her iş ayrı commit (`Teslim P1: ...` …). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Kod İngilizce, arayüz metni tam Türkçe. Kural 7: piksel sabiti yok. Hukuki dil yok (`archive/SOZLESME_IMZA_CONTRACT.md` S-a).

Kaynak: 2026-11-04 sahibi + perdeci istekleri. Yürürlükte: `archive/SOZLESME_IMZA_CONTRACT.md`; S-g burada değişiyor (P3).

## 1. Ne var, ne yok
**Var:** P1 dosya adı, belgede numara, vergi bilgisi · P2 ödeme şartları, müşteri TC · P3 imzalar kalarak düzenleme.
**Yok:** PDF önizleme ekranı (ayrı contract, PM önce paket uyumunu dener) · dosya adında ayırt edici sonek (sahibi karar verecek, P1 notu) · TC checksum doğrulaması · müşteri kartında TC · jaluzi (Revize O beklemede).

## 2. Migration v16
```sql
ALTER TABLE shop_settings ADD COLUMN shop_tax_office TEXT;
ALTER TABLE shop_settings ADD COLUMN shop_tax_number TEXT;
ALTER TABLE orders ADD COLUMN payment_terms TEXT;
ALTER TABLE order_contracts ADD COLUMN customer_national_id TEXT;
ALTER TABLE order_contracts ADD COLUMN reopened_at TEXT;
```
Hepsi `NULL` doğar, boş metin saklanmaz (`null`). `rows.ts`, `loadAll`, persister farkı, yedek bunları taşır. Eski yedek açılır. Migration testi `migrationV15.test.ts` deseninde.

## 3. Kararlar — KİLİTLİ

### P1 · Dosya adı, numara, vergi bilgisi
1. **Dosya adı:** küçük harf, numara yok: `teklif-ayse-yilmaz.pdf`, `imalat-foyu-ayse-yilmaz.pdf`, `sozlesme-ayse-yilmaz.pdf`. Türkçe karakter ASCII'ye iner (`lib/fileName.ts` mevcut katlama). Müşteri adı yok ya da "—" ise `teklif.pdf`. `documentFileName`, `contractFileName`, `pdfFileName` imzalarından numara kalkar, çağıranlar güncellenir. Tek noktadan değişecek biçimde yaz; sonek kararı sonra buraya eklenecek.
2. **Belgede numara yok:** teklif, imalat föyü, sözleşme ve eki, ekrandaki sözleşme belgesi (`ContractDocumentView`). `renderDocumentHtml` başlık numarası ve `renderContractHtml` alt satırı: alt satır yalnız "Satış Sözleşmesi". Eski anlık görüntüde alan dursa da basılmaz (render okumaz). Yeni modellerden alan kaldırılabilir, eski JSON parse edilmeye devam eder.
3. **Uygulama içi numara kalır:** liste, arama, özet başlığı, "Sözleşme · #N", imza modalı alt başlığı. Değişmez.
4. **Vergi bilgisi:** `ShopSettings.shopTaxOffice`, `shopTaxNumber`. `ShopInfoFormBox`ta telefonun ardından "Vergi Dairesi" ve "Vergi No". Vergi No sayısal klavye, metin olarak saklanır (ham `Number()` yok). Firma kartı (`ShopInfoCard`) doluysa gösterir.
5. **Yalnız sözleşmede basılır,** satıcı bloğunda, doluysa: `Vergi Dairesi: X · Vergi No: Y` (tek dolu olan da yazılır). Teklif ve föy değişmez. `ContractParty`ye isteğe bağlı alan; anlık görüntüye girer, eski görüntüde yoktur ve hatasız basılmaz.

### P2 · Ödeme şartları ve müşteri TC
1. **Ödeme şartları siparişe aittir,** her siparişte değişir: `Order.paymentTerms: string | null`. Hazır metin yok, ayar yok.
2. **Giriş:** sözleşme ekranı sağ panelinde, imza durumunun üstünde çok satırlı "Ödeme Şartları" alanı. İlk imzadan sonra salt okunur.
3. **Store:** `setOrderPaymentTerms(orderId, text)`. Kilitli siparişte yazılabilen tek tük alanlar (kapora, teslim tarihi, L-b) gibi kilit koruması dışında; ama sözleşmede en az bir imza varsa no-op. Boş metin `null`.
4. **Belge:** `ContractDocument.paymentTerms?: string | null`, `buildContractDocument` doldurur, anlık görüntüye girer. Ekranda ve PDF'te para kutularının hemen altında, başlığı **"ÖDEME ŞARTLARI"**, metin kalın ve gövdeden belirgin büyük, hafif çerçeveli bölüm (değerler renk tokenlarıyla, yeni renk yok). Boşsa bölüm hiç çizilmez. Satır sonları korunur, `escapeHtml`den geçer.
5. **TC yalnız sözleşme kaydında:** `OrderContract.customerNationalId: string | null`. Anlık görüntüde değil (satıcı önce imzalamış olabilir), imza gibi ayrı alan. Müşteri kartına yazılmaz: en az kişisel veri ilkesi. Kayıt silinince gider.
6. **Giriş:** yalnız **Müşteri İmzası** modalında, başlığın altında tek satır "T.C. Kimlik No (isteğe bağlı)". Sistem sayısal klavyesi, yalnız rakam kabul eder, en çok 11 hane. Boş ya da tam 11 hane geçerli; 1–10 hane iken Onayla pasif ve alan altında kehribar "11 hane olmalı". İmza yenilenince mevcut değerle dolu açılır. Satıcı modalında alan yok.
7. **Klavye ve imza alanı:** imza alanına dokunmak klavyeyi kapatır. Klavye açılıp kapanınca alan boyutu değişirse çizgi koordinatı bozulmamalı: `Signature` alanın o anki boyutunu saklıyor. Klavye açıkken çizime başlanmasını engelle ya da alanı klavyeden etkilenmeyecek biçimde yerleştir; yöntemi §5'e yaz. PM emülatörde bakacak.
8. **Belge:** alıcı bloğunda doluysa `T.C. Kimlik No: <değer>`. Yalnız sözleşme ekranı ve sözleşme PDF'i. Teklifte, föyde, sipariş özetinde, arama dizininde, logda yok.
9. `signContract` imzasına değer eklenir; satıcı imzası var olan değeri değiştirmez.

### P3 · İmzalar kalarak düzenleme (S-g değişir)
**Kural:** imzalı belge imzalandığı haliyle kalır, müşterinin görmediği içerik imzanın üstüne yazılmaz. Sipariş değişir, teklif ve föy yeni haliyle çıkar, sözleşme donmuş kalır.

1. **Kilit açma:** `confirmUnlockOrder`, imzalı siparişte üç düğme: "Vazgeç", **"İmzalar Kalsın, Aç"**, **"İmzaları Sil ve Aç"** (yıkıcı). Başlık "Sipariş düzenlemeye açılsın mı?". Metin: **"Bu siparişin imzalı sözleşmesi var. İmzalar kalırsa sözleşme imzalandığı haliyle durur, yaptığınız değişiklikler sözleşmeye yansımaz. Yeni içeriği imzalatmak için imzaları silin."** İmzasız siparişte değişiklik yok.
2. **Store:** `unlockOrder(orderId, { keepContract })`. `keepContract: true`: kilit kalkar, sözleşme kalır, `contract.reopenedAt` zaman damgası alır (varsa ilk değer korunmaz, son açılış yazılır). `false` ya da verilmemiş: bugünkü davranış. Zaman çağırandan gelir (mevcut desen).
3. **Yeniden kilit:** `lockOrder` sözleşmeye ve `reopenedAt`e dokunmaz.
4. **Görünen uyarı:** `contract.reopenedAt` doluysa Sipariş Özeti'nde kehribar şerit ve sözleşme ekranında durum kutusunun altında: **"Sipariş imzadan sonra düzenlemeye açıldı · GG.AA.YYYY SS:DD. Sözleşme imzalandığı haliyle duruyor."** Değişiklik olup olmadığı hesaplanmaz, metin yalnız olanı söyler.
5. **Sözleşme PDF'i değişmez,** üstüne not basılmaz. Eki de anlık görüntüden.
6. **Yeniden imza:** "İmzaları Sil ve Aç" → kilitle → yeni imza. Yeni düğme yok. Kayıt silinince `reopenedAt` ve TC de gider.
7. **Koruma aynı:** kilitsiz siparişte `signContract` no-op, sözleşme düğmesi kilitsizken çizilmez, imzalı sipariş silinmez (`canDeleteOrder`).

## 4. Testler
1. Migration v16: eski veri korunur, alanlar `null`, ikinci migrate no-op, v15 yedeği açılır.
2. Kalıcılık gidiş-dönüş: beş alan.
3. Dosya adları: Türkçe karakter, boş ad, "—"; numara yok.
4. Teklif, föy, sözleşme HTML'inde "Sipariş #" yok; eski anlık görüntüyle de yok.
5. Vergi: dolu, tek dolu, boş; yalnız sözleşmede; eski anlık görüntü hatasız.
6. Ödeme şartları: belgede kalın bölüm, boşken yok, satır sonu, HTML kaçışı; imzadan sonra `setOrderPaymentTerms` no-op; anlık görüntü sonradan değişmez.
7. TC: filtre ve uzunluk kuralı saf fonksiyonla; satıcı imzası değeri değiştirmez; yalnız sözleşmede; arama dizininde yok.
8. `unlockOrder`: `keepContract` iki hali; kalınca imzalar ve görüntü aynı, `reopenedAt` dolu; sipariş değişince görüntü aynı; `lockOrder` korur; silme bugünkü gibi.
9. Mevcut testleri yeni karara göre güncelle, gerekçesiz silme.

## 5. Dev notları
(Dev buraya yazar: contract'tan sapma, karşılaşılan durum, açık gözlem.)

**Durum:** P1 `18f08e1`, P2 `ae402a4`, P3 `dca665c`. tsc temiz, jest 1684/1684. Emülatör, adb, Gradle, push yok; cihaz doğrulaması PM'in.

**P1**
- Migration v16 tek, beş alan P1'de kuruldu (`shop_tax_office`, `shop_tax_number`, `payment_terms`, `customer_national_id`, `reopened_at`). Eski testlerdeki sabit sürüm 15 -> 16 (önceki turlardaki desen); `migrationV15.test.ts`teki yedek testi de 16 bekliyor. Yeni: `migrationV16.test.ts`.
- Dosya adı tek noktada: `pdfFileName(prefix, customerName)` (`lib/fileName.ts`), küçük harf; `documentFileName(kind, customerName)`, `contractFileName(customerName)`. Ayırt edici sonek kararı gelirse yalnız burası değişir.
- Numara modellerden kalktı: `DocHeader.orderNumber`, `ContractDocument.orderNumber`, `BrandHeader.orderNumber`. Render zaten okumuyor; eski JSON'da alan dursa da basılmıyor (test). `.doc-no` CSS'i de kalktı. Sözleşme altbilgisi yalnız "Satış Sözleşmesi". Uygulama içi numara (liste, özet başlığı, "Sözleşme · #N", imza modalı alt başlığı) aynen duruyor.
- Vergi: `ContractParty.taxOffice/taxNumber` isteğe bağlı; `partyTaxLine` ekran ve PDF'te ortak. `setShopInfo` vergi alanlarını isteğe bağlı alır (verilmezse dokunmaz), kırpar, boş `null`. Vergi No kısıtsız metin (yalnız sayısal klavye); rakam filtresi contract'ta istenmediği için eklenmedi.
- Firma kartında vergi satırı yalnız doluysa çizilir.

**P2**
- Ödeme şartları taslağı `ContractScreen`de yerel durum: belge önizlemesi taslaktan canlı çizilir, depoya odak kaybında ve imza açılmadan önce (`openSigning`) yazılır (her tuşta kalıcı yazım yok). İlk imzadan sonra alan `editable={false}`.
- `setOrderPaymentTerms`: `allowLocked` ile (kilitliyken yazılır), `hasAnySignature` ise no-op.
- TC: `domain/nationalId.ts` (filtre, geçerlilik, normalize). `signOrderContract/signContract` son parametre `nationalId?`: yalnız müşteri imzasında yazılır, verilmezse mevcut kalır, 1-10 hane reddedilir. Satıcı imzası dokunmaz. Alıcı bloğunda `contract.customerNationalId`ten basılır (anlık görüntüde değil); teklif/föy/arama/anlık görüntüde yok (testli).
- **Madde 7, klavye ve imza alanı (yöntem):** T.C. alanı modalın başlık altında, imza alanının ÜSTÜNDE. (a) T.C. alanına odaklanınca (`onFocus`) imza alanının o anki, klavyesiz boyutu kilitlenir: klavye açılınca modal küçülüp `onLayout` yeni boyut verse de `area` değişmez (`lockedRef`); `keyboardDidHide` (ya da yazılım klavyesi yoksa `onBlur`) kilidi açıp son ölçüyü uygular. `createSignature` hep bu kilitli/klavyesiz boyutla çalışır, koordinatlar bozulmaz. (b) Klavye açıkken (ya da kilit varken) imza alanına dokunmak yalnız `Keyboard.dismiss()` yapar, çizgi başlatmaz (`strokeActiveRef`; `Move` yalnız aktif çizgide ekler). İlk dokunuş klavyeyi kapatır, ikinci dokunuş çizer. PM emülatörde bakacak: klavye açık/kapalı geçişte hem çizgi konumu hem Onayla sonrası PDF/ekrandaki imza.
- Onayla, T.C. 1-10 hanedeyken pasif; alan altında kehribar "11 hane olmalı". İmza yenilenince alan mevcut değerle dolu açılır; satıcı modalında alan yok.

**P3**
- `unlockOrder(orderId, { keepContract?, at? })`: `at` verilmezse şimdi. Sözleşme yoksa iki hal aynı. `lockOrder` dokunmaz (testli).
- `confirmUnlockOrder` imzalıda üç düğme: Vazgeç / "İmzalar Kalsın, Aç" / "İmzaları Sil ve Aç" (yıkıcı); metin birebir contract'taki. Android `Alert` üç düğmeyi destekler; düğme sırası Android'de yan yana dizilir, PM cihazda bakar.
- Uyarı: `contractReopenNotice` + `components/shared/ReopenedNotice.tsx`. Sipariş Özeti'nde tam genişlik şerit (kilit/uyarı şeridinin altında, `reopenedAt` doluyken hep), sözleşme panelinde durum kutusunun altında kutu.
- Sözleşme PDF'ine not basılmıyor, anlık görüntüden çiziliyor (değişiklik yok).
- Açık gözlem: kilit kalkık ama imzalı sözleşme duran siparişte (`keepContract`) ödeme şartı yazılamaz (imza var); gerekirse "İmzaları Sil ve Aç". Ayrıca ölçü ekranındaki kilit şeridi aynı `confirmUnlockOrder`ı çağırdığı için yeni üç düğme orada da çıkar, ayrıca kehribar şerit yalnız Özet ve sözleşme ekranında.
