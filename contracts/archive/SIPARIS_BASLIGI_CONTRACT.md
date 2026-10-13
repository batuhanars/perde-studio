# Sipariş Başlığı: Model No + Sipariş Notu (F1-4'ün kalanı) — Contract

**Tarih:** 2026-10-13 · **PM:** Opus · **Dev:** Sonnet
**Kaynaklar:** isterler §3 F1-4 ("Sipariş başlığı: sipariş tarihi, teslim tarihi, model no, not"), usta görüşmesi 2026-07-24 (kağıdın başlık alanları: "Müşteri adı, telefon, adres, sipariş tarihi, teslim tarihi, model no, not"), `contracts/archive/SIPARIS_OZETI_CONTRACT.md` §1 ("model no ve not düzenleme (F1-4'ün kalanı)" bilerek ertelenmişti), `contracts/archive/SIPARIS_KILIT_CONTRACT.md` L-b (kilitliyken yalnız kapora ve teslim tarihi yazılır; notlar engelli).

**Sahibi kararları (2026-10-13):** model no **serbest metin** (anlamı kağıtta tanımlı değil, alan uydurulmaz) · model no ve sipariş notu **hiçbir belgeye basılmaz** · yer: Sipariş Özeti.

Tek tur. `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor · emülatörde denendi. **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru; ham kontrol karakteri yazma.

## 1. Ne, ne değil
**Var:** `Order.modelNo` ve `Order.note` için store eylemleri ve Sipariş Özeti'nde girişleri.
**Yok:** şema değişikliği (kolonlar v1'den beri var) · PDF'e basma · arşiv aramasına ekleme · ölçü ekranında gösterme · model no için biçim/doğrulama.

## 2. Kararlar: KİLİTLİ

**H-a. Veri ve store.** `orders.model_no` ve `orders.note` v1'den beri şemada; `rows.ts` eşlemesi ve yedek zaten taşıyor olmalı. Dev doğrular, eksikse tamamlar. Store'a `setOrderModelNo(orderId, text)` ve `setOrderNote(orderId, text)`: ikisi de `normalizeOptionalText`'ten geçer (kırp, boş → `null`, `""` saklanmaz) ve `patchOrder`'ın **kilit korumalı** yolunu kullanır (`allowLocked` YOK; L-b: kilitliyken yazmaz). Değer değişmediyse no-op.

**H-b. Model no: üst çubukta.** Sipariş Özeti üst çubuğunda (`SummaryTopBar`) "SİPARİŞ TARİHİ" ve "TESLİM TARİHİ" kutularının yanına aynı görsel dille üçüncü kutu **"MODEL NO"**: değer ya da boşsa "—". Dokununca mevcut `FormModal` tek alanla açılır (etiket "Model No", serbest metin, tek satır, Kaydet/Vazgeç). Kilitliyken kutu dokunulmaz (değer görünür). Dar ekranda üst çubuk taşmaz: üç kutu oranla küçülür, değer tek satır "…" (dev mevcut üst çubuk düzenine uyar, notlara yazar).

**H-c. Sipariş notu: liste sütununda kart.** Özetin sol sütununda, aksesuar grubunun altında **"SİPARİŞ NOTU"** kartı (oda/aksesuar kartlarıyla aynı kart dili, başlık stili aynı):
- Not varsa metnin tamamı (çok satırlı, kısaltılmaz); kartın sağ üstünde "Düzenle".
- Not yoksa kesikli "+ Not Ekle" (aksesuardaki "+ Kalem Ekle" diliyle).
- Düzenleme `FormModal`, tek **çok satırlı** alan (Enter satır ekler; bu formda zincir yok), Kaydet/Vazgeç. Boş kaydetmek notu siler (`null`).
- Kilitliyken: not varsa yalnız metin (Düzenle yok); not yoksa kart hiç çizilmez.
- Yığılmış (dar) düzende kart, tutar kartının üstünde, liste bölümünün sonunda kalır.

**H-d. Belgeler.** PDF görünüm modeli ve HTML bu alanları **okumaz**; mevcut `renderDocumentHtml` testine "model no ve sipariş notu HTML'de yok" iddiası eklenir (fixture'da dolu değerlerle).

## 3. Testler (zorunlu)
1. `setOrderModelNo` / `setOrderNote`: kırpma, boş → `null`, değişmeyen değer no-op, kilitliyken yazmaz (state ve kalıcı yazım yok), kilit açılınca yazar.
2. Kalıcılık: değerler DB'de `model_no` / `note`; yeniden açılışta yerinde; yedek round-trip.
3. Belge: dolu model no ve not HTML'e girmiyor (teklif ve föy).

## 4. Emülatör
Açık siparişte Model No gir → kutuda görünür; Sipariş Notu ekle (çok satırlı) → kartta tam metin; force-stop → yerinde; notu boşalt → "+ Not Ekle"; kilitle → kutu ve kart salt okunur, notsuz siparişte kart yok; teklif PDF'inde model no/not yok; dar pencere (`wm size`) üst çubuk taşmıyor. Ekran görüntüleri scratchpad'e `sb-` önekiyle.

## 5. PM cihaz doğrulaması (SM-X210, release APK)
1. Kaldırmadan kurulum; veri yerinde.
2. Fiyat Test #5 (açık): Model No "A-12" → kutuda; Sipariş Notu iki satır → kartta; force-stop → yerinde.
3. #6 (kilitli): Model No kutusu dokunulmuyor, not kartı yok; kilit aç → düzenlenebilir → yeniden kilitle.
4. #5 teklifi (önce kilitle) yazdırma yolundan çekilir: metinde "A-12" ve not metni yok.

## 6. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

**Notlar (dev, 2026-10-13):**
- Karar gerektiren bir şey çıkmadı.
- Üst çubuk dar ekran çözümü: üç kutu da `clampWidth` genişliğiyle başlar, `flexShrink: 1` + `minWidth: 0` ile oranla küçülür; sağ kutu grubu `shrink`; değer `numberOfLines={1}` + "…". 1280x1600 dikey emülatör penceresinde taşma yok, ama başlık metni "Sipariş…" diye kısalıyor (kutular öncelikli). Yeni sabit eklenmedi.
- Model No formunda Enter kaydeder (`onSubmitEditing`), tek satır alan; not formunda Enter satır ekler.
- Emülatörde belge (PDF) yazdırma yolu denenmedi; "HTML'de yok" iddiası jest testiyle kapalı (§3/3).

### PM denetimi + §5 cihaz doğrulaması (2026-10-13, `3d5b087`, SM-X210 release APK): 4/4
tsc temiz, jest 958/958 (+6). `sb-03.png`: üst çubukta SİPARİŞ TARİHİ · TESLİM TARİHİ · MODEL NO, sol sütunda SİPARİŞ NOTU kartı. `rows.ts`/yedek zaten taşıyordu (değişiklik yok, testle doğrulandı).
1. ✓ Kaldırmadan kurulum; veri yerinde.
2. ✓ #5: Model No "A-12" → kutuda; not "Montaj sabah 9 / Kapici ile gorusulecek" (Enter satır ekledi) → kartta tam metin + "Düzenle"; force-stop → ikisi yerinde.
3. ✓ #5 kilitlenince Model No kutusu form açmıyor, notta "Düzenle" yok (metin görünür); kilit açılınca ikisi yeniden düzenlenebilir (#5 açık bırakıldı). #6 (kilitli, notsuz): SİPARİŞ NOTU kartı yok.
4. ✓ #5 kilitliyken teklif yazdırma yolundan çekildi: "Sipariş #5" var; "A-12", "Montaj", "Kapici", "Model" yok.
Geçti; push, arşiv.
