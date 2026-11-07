# Teslim Revize AO: Hesap Görünümü (katlanan adımlar + formül) — Contract

**Tarih:** 2026-11-07 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AN (kod 13 / 1.0.12). **Migration yok. Paket yok.** Kod `mobile/` altında.

Alt görev başına bir commit (`Teslim AO1: ...` … `AO4`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: sahibi ↔ PM beyin fırtınası 2026-11-07 (hafıza `hesap-gorunumu-revizesi`). Şikâyetler: (1) fiyat penceresinde Marka/Model/Renk sütunları ~1,5 satıra daralmış; (2) ek kalemlerin fiyatı nasıl etkilediği belli değil ("· Ek kalemlerle 11.000 TL" yetmiyor); (3) Sipariş Özeti'nde fark/ek kalem satırı "JALUZİ 1" etiketiyle ayrı ürün gibi duruyor.

## 0. Değişmeyenler — KİLİTLİ
- **Para kuralı değişmez.** `lineTotal`, `addonTotal`, `layerTotal`, `layerMissingPriceCount`, `orderMoney` dokunulmaz; mevcut tutar testleri aynen geçer. İş görünüm.
- Veri modeli, store eylemleri, DB, yedek: değişmez. Store'a yeni eylem eklenmez.
- **İmzalı sözleşme görüntüsü değişmez.** `contract.ts` teklif belgesini (`QuoteDocument`) JSON olarak saklıyor. Belge modeline eklenen her alan **isteğe bağlı** olur (`?`); alanı olmayan eski görüntü bugünkü gibi düz satırlarla çizilir. Testle doğrula (eski biçimli bir görüntü JSON'u ile render).
- Ölçü ekranı sağ panelindeki ürün satırı (`amountLine`) değişmez.
- Kural 7: piksel sabiti yok, ölçüler oran ya da mevcut `TOUCH` / `LAYOUT` sabitleri.

## 1. Ortak hesap satırları (AO1) — tek kaynak
Fiyat penceresi, hızlı menü kartı, Sipariş Özeti, teklif ve föy **aynı saf fonksiyondan** okur (`domain/` altında; `pricing.ts` içinde ya da yeni `domain/layerCalc.ts`, ad dev'in seçimi).

1. `layerCalcLines(layer)` → katmanın hesap satırları, sırayla:
   - **Taban satırı:** ad = ürün tipinin adı (`productTypeLabel(layer.type)`: "Jaluzi", "Tül", "Rustik" …), `quantity`, `unit` (`layerQuantityUnit`), `unitPrice`, `total` (`lineTotal`).
   - **Ek kalem satırları:** `layer.addons` sırasıyla (fark kalemi zaten başta, AN/6), ad = kalem adı, `addonId`, kendi birimi/miktarı/fiyatı, `total` (`addonTotal`), `source`.
   - Her satırda `counted: boolean` = `total !== null`. Toplama girmeyen satır görünür kalır.
   - Sonuç: `{ lines, total: layerTotal(layer), uncounted: number }`. Toplam **`layerTotal`'dan** gelir, burada yeniden toplanmaz.
2. Satır metinleri tek yerde: `"5,00 m² × 950 = 4.750 TL"` (mevcut `formatQuantity` / `formatMoneyAmount` / `formatMoney`). `counted: false` satırın tutar yerinde **"toplama girmedi"**; birim fiyatı boşsa fiyat yerinde "fiyat girilmedi", miktarı boşsa miktar yerinde "—".
3. **Kısa formül** (hızlı menü "Fiyat Gir" kartı): `quickCalcText(layer)`:
   - Sayılan ek kalem yoksa: bugünkü `pricingAmountLine` aynen (pile adı dahil).
   - 1–2 sayılan ek kalem: `4.750 + 6.250 = 11.000 TL` (taban tutarı, kalem tutarları, toplam).
   - 3+ sayılan ek kalem: `4.750 + 3 ek kalem = 12.500 TL`.
   - Taban tutarı yokken: `Perde fiyatı girilmedi · Ek kalemler 400 TL`.
4. `withAddonsTotalText` ve `pricingRowModel.amountLineWithAddons` (AN6/28) **kaldırılır**, kullanıldıkları iki yer yeni yardımcılara geçer. Testleri yeni kurala göre güncellenir (silinmez, dönüştürülür).
5. **Tutar Özeti işaretleri:** `MoneyRow`'a `sign: '' | '+' | '−' | '='` alanı (`orderMoneyRows` tek yerde atar): Liste Toplamı `''`, Aksesuar `'+'`, İskonto `'−'`, Anlaşılan Tutar `'='`, Genel Toplam `'='`, Alınan Kapora `'−'`, Kalan `'='`. İki sıra da (yeni ve eski sipariş) matematik olarak doğru okunur; testle her iki sırayı doğrula. İşaret ayrı alanda olduğu için **değer metninde eksi tekrarlanmaz**: `discountDisplay`'in "−" önekli değeri işaretli gösterimde öneksiz kullanılır (dev en temiz yolu seçer; eski çağıranlar varsa davranışları korunur).

## 2. Fiyat penceresi: katlanan adımlar (AO2)
Dosya: `screens/measurement/components/PricingModal.tsx` (ve gerekirse yeni alt bileşenler aynı klasörde).

### Sütunlar
6. **Sol sütun = seçimler (adımlar).** **Sağ sütun = hesap.** Sağ sütun her zaman görünür.
7. Adımlar ürüne göre: **1 · Katalog** (başlık bugünkü `catalogSectionTitle` metni, numarasız taban: "Kumaş Kataloğu" / "Mekanik Kataloğu" / "Rustik") her üründe; **2 · Tür** yalnız `hasVariantPicker` ürünlerde (jaluzi); **2 · Pile** yalnız pileli ürünlerde (`hasPleat` bugünkü koşulu: tül/fon/güneşlik + varsayılan birim; güneşlikte "(isteğe bağlı)" kalır). Hiçbir üründe ikisi birden yok; ikinci adım yoksa yalnız 1. adım vardır. **Sıra değişir: Katalog önce, Tür sonra** (pizza: taban, sonra fark). **Pile sol sütuna, 2. adıma taşınır** (seçim olduğu için; PM kararı).
8. Sağ sütun sırası: **Miktar ve Fiyat** kartı (bugünkü miktar/birim fiyat kutuları, öneri etiketi, "Önerilene dön", tuş takımı aynen) → **Hesap** kartı (madde 12) → **"+ Ek Kalem"** düğmesi.

### Katlanma kuralı
9. Aynı anda en çok **bir adım açık**. Katlı adım tek satır: `✓` (seçim varsa) ya da boş daire, adım adı, seçimin özeti, sağda "Değiştir". Satırın tamamı dokunma hedefi (≥ `TOUCH.rowMin`), dokununca o adım açılır, diğeri katlanır.
   - Katalog özeti: kaydın etiketi + fiyatı/birimi (`Tac – Ahşap 50 mm · 950 TL / m²`); yoksa "Seçilmedi".
   - Tür özeti: tür adı + `variantDiffText` (`Kumas Picasso · +1.250 TL/m²`); yoksa "Seçilmedi".
   - Pile özeti: pile adı; yoksa "Seçilmedi".
10. **Açılışta hangi adım açık:** kayıt seçilmemişse 1. adım; kayıt seçili ve 2. adım **Pile** olup pile seçilmemişse (güneşlik hariç, orada isteğe bağlı) 2. adım; diğer her durumda **hepsi katlı** (var olan perdeyi düzeltirken hesap öne çıkar). Tür isteğe bağlıdır, açılışta açtırmaz.
11. **İlerleme seçimle olur, "İleri" düğmesi yok:**
   - 1. adımda **kayıt seçilince** (Renk/Varyant satırı, Son Kullanılanlar çipi ya da "+ Yeni …" formundan dönen yeni kayıt) adım katlanır; 2. adım varsa açılır, yoksa hepsi katlı. Yalnız marka/model seçmek katlamaz.
   - 2. adımda bir seçenek **seçilince** katlanır (hepsi katlı). Seçili çipe yeniden dokunup kaldırmak katlamaz.
   - Kilitli siparişte (`readOnly`) adımlar açılıp bakılabilir, seçim bugünkü gibi devre dışı.

### 1. adım açıkken yer kazanımı (asıl şikâyet)
- Arama kutusu satırının sağına iki ikon düğme: **"+ Yeni …"** (`newLabel`, ikon `add`) ve **"Kataloğu Düzenle"** (ikon `edit`). `accessibilityLabel`'lar bugünkü metinler; her biri ≥ `TOUCH.buttonMin` kare. Alttaki iki büyük düğme kalkar.
- **Son Kullanılanlar** tek satır, yatay kayan küçük çipler: `Tac Ahşap 50 mm · 950 TL` (tek satır, `numberOfLines={1}`, yükseklik `TOUCH.rowMin`). Büyük kartlar (`PRICING_RECENT_CARD_*` oranları) kalkar; kullanılmayan sabitler silinir.
- Marka/Model/Renk sütunları kalan bütün yüksekliği alır (`flex: 1`).
- **Kabul ölçütü:** 2560×1600 emülatörde, jaluzide 1. adım açıkken Marka sütununda **en az 4 satır tam** görünür (bugün ~1,5). Dev bunu ölçemez; PM ölçer. Dev oranlarla buna yetecek yeri açar ve raporda hesabını yazar.
- "Tür farkı katalog fiyatına eklenir." açıklaması Tür adımının içinde kalır.

### Hesap kartı (sağ)
12. Başlık "Hesap". Satırlar `layerCalcLines`'tan (madde 1):
    ```
      Jaluzi                5,00 m²  ×   950  =   4.750
    + Kumas Picasso farkı   5,00 m²  × 1.250  =   6.250   ⋮
    + Montaj                1 adet   ×   500  =     500   ⋮
    ─────────────────────────────────────────────────
      Toplam                                   11.000 TL
    ```
    - Ek kalem satırı "+" ile başlar ve **bugünkü `LayerAddonsSection` satırının ⋮ menüsünü** taşır (düzenle, kaldır; davranış aynı, form aynı). Menü mantığı kopyalanmaz, ortak bileşene çıkarılır ya da `LayerAddonsSection` bu karta dönüşür (tek kullanıcısı `PricingModal`).
    - Taban satırının ⋮'su yok (miktar/fiyat yukarıdaki kutulardan).
    - `counted: false` satır soluk (`opacity` ya da `text-text-label`) ve tutar yerinde "toplama girmedi".
    - Ek kalem yoksa kartta yalnız taban satırı + Toplam (çizgiyle). Kart her zaman var.
    - Sayı sütunları sağa hizalı; uzun kalem adı sarar (kesilmez), sayılar kaymaz.
13. **Alt şerit:** sol metin `Toplam 11.000 TL` (`layerTotal`, kalın); katman siparişe dahil değilse `Toplam 11.000 TL · siparişe dahil değil`. Sağda Tamam aynen. Eski `pricingSummaryLine` + `withAddonsTotalText` satırı kalkar.
14. Dar ekran (`stacked`): aynı adımlar ve aynı kart, tek kaydırılan sütunda (adımlar üstte, hesap altta).

### Hızlı menü
15. `ProductQuickModal` "Fiyat Gir" kartı ikinci satırda `quickCalcText(layer)` (madde 3). Kayıt adı satırı aynen.

## 3. Sipariş Özeti (AO3)
Dosyalar: `domain/orderSummary.ts`, `screens/summary/RoomGroupCard.tsx`, `screens/summary/MoneyCard.tsx`.

16. **Perde grubu:** katmanın satırı bugünkü gibi (rozet, kayıt adı, tür/seçenek alt satırları, durum çipi, `miktar × fiyat = tutar`). **Ek kalem satırları** onun altında:
    - Rozet **tekrarlanmaz** (bugünkü "JALUZİ 1" ek kalemde kalkar); yerinde girinti.
    - Ad "+" ile başlar: `+ Kumas Picasso farkı`. Durum çipi kalır (kendi `supplyStatus`'u). Sayılar aynı sütunlarda.
    - Ek kalemi olan perdenin altında ince çizgi ve **alt toplam satırı**: `Jaluzi 1 toplamı      11.000 TL` (`layerTotal`; etiket katmanın etiketi). **Ek kalemi olmayan perdede alt toplam satırı yok**, bugünkü tek satır.
    - Sayılmayan kalem (`counted: false`) soluk, tutarında "toplama girmedi".
17. "Siparişe dahil değil" kartı aynı gruplamayı kullanır (alt toplam dahil, toplama girmediği zaten kartın başlığında).
18. Satır yapısı tek kaynaktan: `orderSummaryRows` / `orderSummaryNotIncluded` grup bilgisini taşır (ör. satırda `addonOf` / grup nesnesi / alt toplam satırı — yapı dev'in seçimi). **Teklif ve föy de AYNI yapıyı okur** (AO4), ayrı bir gruplama yazılmaz. Oda alt toplamı (`subtotal`) değişmez.
19. **Tutar Özeti (`MoneyCard`):** her satırın solunda `sign` (madde 5) ayrı dar sütunda; `'='` satırlarının üstünde ince çizgi. Mevcut düzenleme (iskonto, kapora dokunma alanları), vurgu ve renkler aynen. İskonto değeri eksi öneksiz (işaret sütunda).

## 4. Teklif ve föy PDF (AO4)
Dosyalar: `domain/document.ts`, `documents/renderDocumentHtml.ts`.

20. **Müşteri Teklifi:** madde 16'nın aynısı belgede. Ek kalem satırı: "Tür" sütunu boş (rozet yok), ad girintili "+ …", ölçü "—", miktar/birim/tutar. Ek kalemi olan perdenin altında `Jaluzi 1 toplamı … 11.000 TL` satırı (yalnız tutar sütunu dolu). Tutar kutusu `MoneyRow.sign` ile işaretli (madde 5, 19 ile aynı görünüm dili).
21. **İmalat Föyü:** ek kalem satırları girintili "+ …", yalnız miktar. **Tür farkı (`source: 'variant'`) föyde yine basılmaz** (AN/17). Föyde alt toplam satırı yok (fiyat yok).
22. Föy/teklif satır sayısı garantisi (`buildOrderDocument` testleri) yeni kurala göre: föy satırları = teklif ürün+ek kalem satırları − tür farkı satırları; alt toplam satırları yalnız teklifte.
23. `VARIANT_FEE_LINES` WeakSet'i, satıra `source` / `addon` bilgisi taşınırsa gereksiz kalabilir; dev sadeleştirebilir (davranış aynı).
24. Madde 0: yeni belge alanları isteğe bağlı; eski imzalı sözleşme görüntüsü bugünkü gibi çizilir (testli).
25. Sayfa kırılması: bir perde grubu (perde + ek kalemler + alt toplam) mümkünse bölünmez (`page-break-inside: avoid` ya da mevcut kırılma deseni). Uzun grup bölünmek zorundaysa bölünür.

## 5. Alt görevler
- **AO1** ortak hesap satırları + kısa formül + `MoneyRow.sign` (madde 1–5), saf, testli. `withAddonsTotalText`/`amountLineWithAddons` kaldırılıp çağıranlar geçirilir (madde 4, 15). Commit.
- **AO2** fiyat penceresi (madde 6–14). Commit.
- **AO3** Sipariş Özeti (madde 16–19). Commit.
- **AO4** teklif + föy (madde 20–25). Commit.

### Dev notları
- **AO1:** `domain/layerCalc.ts` (`layerCalcLines`, `quickCalcText(layer, pleatName?)`; satırda hazır `quantityText/priceText/totalText/text`). `quickCalcText` pile adını ikinci parametreyle alır (`pricingRowModel` geçirir; `pricingRowModel.amountLineWithAddons` yerine `quickCalc`). `withAddonsTotalText` kaldırıldı; `pricingSummaryLine` duruyor (artık çağıranı yok, testi var, silinmedi). `MoneyRow.sign`; `discountDisplay` / `formatDiscount` ek parametre `withSign = true` alır (eski çağıranlar eksili gösterimi aynen alır, `orderMoneyRows` `false` geçer). Tutarı olmayan iskonto/kapora (`—`) satırında da işaret `−` (contract literal).
- **AO2:** Adım mantığı saf: `domain/pricingSteps.ts` (`initialOpenStep`, `stepAfterSelect`, `pricingStepsOf`, `secondStepOf`, `hasPleatStep`). Hesap kartı `LayerCalcCard.tsx` (`LayerAddonsSection.tsx` yeniden adlandırıldı, menü/form mantığı aynı). Hesap satırı düzeni sapma: sağ sütun 280-330 dp olduğundan satır iki katlı (üstte ad, altta `miktar × fiyat` solda, `= tutar` sağa yaslı) tek satır örneği yerine. Seçili çipe dokunup kaldırmak ve marka/model seçmek katlamaz. Pile/Tür formundan dönen yeni kayıt da seçim sayılır, katlar. `PRICING_RECENT_CARD_HEIGHT_RATIO` silindi; `PRICING_RECENT_CARD_WIDTH_RATIO` Tür çipinin en az genişliği için duruyor. 2. adım açıkken sol sütun kaydırılır, Katalog açıkken sütunlar kalan yüksekliği alır.
- **AO2 yer hesabı (ölçülmedi):** 2560x1600 emülatörde dp yüksekliği ~H. Pencere = 0,855 H. Sabitler: başlık ~57 + "Siparişe dahil" 44 + alt şerit ~84 + gövde dikey boşluk 32 = ~217 dp. H=800 için gövde ~467 dp. Katalog açıkken sol sütun: başlık 18+8, arama satırı 52+8, Son Kullanılanlar çipleri 44+8, katlı 2. adım 44+8 = ~190 dp; sütunlara ~277 dp kalır, sütun başlığı ~30, satır `TOUCH.rowMax - 4` = 48: (277-30)/48 = ~5,1 satır (hedef >= 4). Bugünkü düzenle (~1,5) kıyas: iki alt düğme (52+8) ve büyük kartlar (~100) kalktı. H daha büyükse (yoğunluk düşükse) satır sayısı artar. Gerçek ölçümü PM yapar.
- **AO3:** Yapı: `SummaryLayerGroup { layerId, label, base, addons, subtotal }` (`subtotal` ek kalemsizde `null`). `summaryLayerGroup` tek kurucu; `SummaryRoomGroup.layers` yeni alan (`rows` düz liste duruyor, aynı satırlar); `orderSummaryNotIncludedGroups` yeni (eski `orderSummaryNotIncluded` bundan türer, dönüş tipi aynı). `NotIncludedCard` artık `groups` alır. Ek kalem satırında rozet yerine boş çip sütunu (girinti) ve `+ ad`; sayılmayan ek kalem satırında `toplama girmedi` (taban satırı bugünkü gibi `—`). `MoneyCard`: `SignedRow` (ayrı dar işaret sütunu, `=` üstünde ince çizgi).
- **AO4:** Teklif ve föy `summaryLayerGroup`tan okur (özet ekranıyla aynı yapı). Belge modeli isteğe bağlı alanlar: `DocLine.addon?`, `LinePrice.groupTotal?` (ek kalemli perdenin SON satırında), `MoneyLine.sign?`. `VARIANT_FEE_LINES` WeakSet'i duruyor (davranış aynı, sadeleştirilmedi). `withoutPrice` `groupTotal`ı da ayıklar. "Bilgi için fiyat" bölümünde de aynı gruplama ve alt toplam var (madde 17 ile tutarlı). Sayfa kırılması: `.tr.keep` (`break-after: avoid`) perde satırını sonraki ek kalem/alt toplamla bağlar; pencere bloğu zaten `break-inside: avoid`. Teklifte sayılmayan ek kalemin tutarı yazdırılan belgede `—` kalır (ekrandaki "toplama girmedi" belgeye taşınmadı). Eski görüntü testi: alanları olmayan model render edilir, yeni işaretleme (`group-total`, `addon-line`, `t-sign`, `keep`, `t-eq`) çıkmaz.
- Ölçemediklerim: hiçbir ekran emülatörde görülmedi (kural). Özellikle bakılacak: Hesap kartı satır düzeni dar sağ sütunda, katlı satır özetlerinin kesilmesi, Marka sütunu satır sayısı, Özet'te işaret sütunu hizası, PDF'te sayfa kırılması.

## 6. Testler
- `layerCalcLines`: ek kalemsiz; fark + elle kalem; sayılmayan kalem (miktar boş, fiyat boş); taban fiyatı boş; toplam = `layerTotal`.
- `quickCalcText`: 0 / 1 / 2 / 3+ kalem, taban yok, pile adı korunur.
- `orderMoneyRows` işaretleri: yeni sipariş ve eski sipariş sırası; iskonto değerinde çift eksi yok.
- Özet satır yapısı: ek kalemli perdede alt toplam var, ek kalemsizde yok; dahil değil kartında da gruplu; oda `subtotal` değişmedi.
- Belge: teklifte alt toplam satırı ve "+" kalemler; föyde tür farkı yok, alt toplam yok, diğer kalemler girintili; satır sayısı garantisi; **eski biçimli sözleşme görüntüsü JSON'u render edilir ve bugünkü çıktıyla aynı yapıdadır**.
- Fiyat penceresi adım mantığı saf yardımcıda (`initialOpenStep(layer, …)`, `stepAfterSelect(...)`): madde 10–11'in bütün durumları (kayıt yok, pile yok, güneşlik, jaluzi, tül, rustik, readOnly).
- Mevcut tutar testleri değişmeden geçer (madde 0).

## 7. PM doğrulaması (emülatör, release APK, 1.0.12 üstüne)
1. Jaluzi, kayıt seçilmemiş perde: pencere 1. adım açık; **Marka sütununda ≥ 4 satır tam** (uiautomator ile ölç). Kayıt seç → 1 katlanır, Tür açılır. Tür seç → katlanır, sağda "+ … farkı" satırı ve Toplam.
2. Aynı perdeyi yeniden aç: hepsi katlı, hesap görünür. "Değiştir" ile 1. adıma dön.
3. Tül, pile seçilmemiş: açılışta 2 · Pile açık (kayıt varsa). Rustik: yalnız 1. adım.
4. Ek kalem ekle (elle, fiyatsız): hesapta soluk "toplama girmedi"; fiyat gir → sayılır, Toplam değişir. ⋮ ile düzenle/kaldır çalışır.
5. Hızlı menü kartı: `4.750 + 6.250 = 11.000 TL`; 3 kalemle "+ 3 ek kalem".
6. Sipariş Özeti: ek kalemli perdede "+" satırlar, rozet tekrarsız, alt toplam; ek kalemsiz perde tek satır. Oda toplamı ve Liste Toplamı AN doğrulamasıyla aynı (#23: 18.425 TL). Tutar Özeti işaretli, iskontoda çift eksi yok.
7. Teklif önizlemesi: gruplu, alt toplam, işaretli tutar kutusu. Föy: "+" kalemler, fark yok, fiyat yok.
8. İmzalı eski bir sözleşmenin görüntüsü açılıyor ve bozulmamış (varsa test siparişinde; yoksa test kanıtı yeter, raporda yaz).
9. Force-stop → aç: aynı.
