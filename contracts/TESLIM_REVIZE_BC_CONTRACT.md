# Teslim Revize BC — Marka 2: marka ekranları — 2026-12-22

**Durum:** DEVREDİLDİ (sahibi onayı 2026-12-22, "sözleşmeyi yaz ve devret").
**Kaynak:** perdeci revizeleri 12-22 madde 4 + sahibi kararları (hafıza notu `perdeci-revizeleri-2026-12-22`). Veri katmanı BB'de bitti ve canlıda (`contracts/archive/TESLIM_REVIZE_BB_CONTRACT.md`): `brands` tablosu (tedarikçi alanlarıyla), `fabrics.brand_id`, sunucu tetiği (metin kazanır), `brandKey`, `cursorSchema`.

**Bu turda bulut şeması DEĞİŞMEZ** (migration yok). Bütün yazmalar mevcut senkron/panel yazım yollarından, `brands` ve `fabrics` satırları olarak gider. Şema ihtiyacı çıkarsa DUR, PM'e dön.

Dev push etmez, emülatöre/Gradle'a dokunmaz, paket eklemez, satır sonlarını korur. Contract dışı ihtiyaçta durur, PM'e döner.

## 1. Ortak kurallar (`shared/domain/brand.ts`, testli)
1. **"Zaten var":** `brandKey(a) === brandKey(b)` (büyük/küçük harf, boşluk, tire, nokta, Türkçe harf farkı yok sayılır). Örnek: "Dowry Art" ↔ "DowryArt", "Taç" ↔ "Tac", "A-OK" ↔ "Aok".
2. **"Benzer, kontrol edin":** `brandKey`ler arasında tek harf farkı (Levenshtein mesafesi 1: bir ekleme, silme ya da değiştirme), YALNIZ iki anahtar da 5+ karakterse. Örnek: "Perdekor" ↔ "Perekor" benzer; "Nona" ↔ "Nova" (4 harf) benzer DEĞİL.
3. Silinmiş (`deleted`) marka hiçbir karşılaştırmaya girmez. Arşivlenmiş marka girer.
4. **Şüpheli gruplar:** markalar "zaten var" ya da "benzer" ilişkisiyle bağlanır, bağlı bileşenler grup olur (2+ üyeli olanlar). Saf fonksiyon, testli (perdecinin canlı listesindeki çiftler test verisi olarak: Taç/Tac, Dowry Art/DowryArt, A-OK/Aok, Perdekor/Perekor).
5. Ürün adı yazılmış markalar ("Motor", "Mercan 50 MM Paolinia Ahşap Jaluzi" gibi) için ÖZEL KURAL YOK; araç onlara özel davranmaz (sahibi kararı: perdeci elle düzeltir).

## 2. Katalog formunda marka seçimi (tablet `FabricFormBox` + panel katalog formu)
1. Marka alanı serbest metin değil, **açılır liste + arama** (combo box): yazdıkça firmanın markaları süzülür (arama `brandKey` üzerinden; "dowry" yazınca "Dowry Art" çıkar). Liste en yeni üstte değil, **ada göre** sıralı.
2. Yazılan metin hiçbir markayla "zaten var" eşleşmiyorsa listenin sonunda **"Yeni marka: X"** satırı çıkar. Seçilince form o adla yeni marka kullanacak demektir (kayıt Kaydet'te oluşur, §2.4).
3. Yazılan metin bir markayla **"zaten var"** eşleşiyorsa "Yeni marka" satırı ÇIKMAZ; eşleşen marka listenin başında durur ("Bu marka zaten var: Dowry Art"). Kullanıcı yeni yazılışla ikinci marka açamaz.
4. Yazılan metin bir ya da daha çok markaya **"benzer"** ise "Yeni marka: X" satırı çıkar ama üstünde uyarı: "Benzer marka var: Perdekor. Kontrol edin." Kullanıcı yine de yeni marka açabilir.
5. **Kaydet:** seçilen mevcut marka → kayıt `brand_id` = o marka, `brand` = marka adı. Yeni marka → aynı yazım işleminde yeni `brands` satırı (yalnız ad; tedarikçi alanları boş) + kayıt ona bağlı. Tablette hızlı ekleme budur; tedarikçi ayrıntısı tablette girilmez (§5).
6. **Düzenleme:** mevcut kaydın markası değiştirilebilir (aynı combo). Marka değişirse `brand_id` + `brand` birlikte yazılır.
7. Mevcut "aynı marka + model + renk zaten var" (duplicate) kuralı aynen kalır.

## 3. Model önerisi (aynı iki form)
- Marka seçiliyken model alanına yazarken o markanın **mevcut modelleri** öneri olarak çıkar (aynı katalog sekmesindeki kayıtlar; arşivliler dahil, silinmişler hariç; tekrarsız, ada göre). Öneri seçilirse model alanına yazılır. Serbest yazım serbest kalır; model ayrı tablo değildir.
- Marka seçili değilse öneri yok.

## 4. Markaları birleştir (tablet + panel, yalnız yönetici)
**Giriş:** Katalog ekranında "Markaları Birleştir" düğmesi (tablette katalog başlığında; panelde Katalog sayfasında). Yönetici değilse görünmez (mevcut katalog yetki kuralı).
1. **Ekran:** §1.4 şüpheli grupları listelenir; her grupta markalar ve her birinin kayıt sayısı. Grup yoksa "Benzer marka bulunamadı." Ayrıca **elle birleştirme**: tüm markalardan 2+ marka seçilip birleştirilebilir.
2. **Doğru yazılış:** kullanıcı gruptaki adlardan birini seçer (radyo). Seçilen marka kalır, diğerleri ona katılır.
3. **Önizleme (Birleştir'den önce):** "N kayıt 'X' markasına taşınacak." Birleştirme sonrası **aynı kayıt ikiye düşüyorsa** (aynı katalog sekmesi + aynı model + aynı renk, `findDuplicateFabric` kuralıyla), uyarı listesi: "Bu kayıtlar aynı olacak; yeni olanı arşive kaldırılacak: Taç · Blackout · Beyaz (2 kayıt)". İptal edilebilir.
4. **Birleştir'de (tek işlem):**
   - Katılan markaların bütün kayıtları: `brand_id` = kalan marka, `brand` = kalan markanın adı.
   - İkiz düşen kayıtlardan **daha yeni olan** (`created_at`) arşivlenir (`archived_at`), SİLİNMEZ. En eskisi canlı kalır. (Arşivli kayıt zaten arşivliyse dokunulmaz.)
   - Katılan markalar `deleted = true` (birleşen marka satırı gider; kayıt yok artık).
   - Kalan markanın tedarikçi alanları boşsa ve katılanlardan birinde doluysa, boş alan doldurulur (çakışmada kalanın değeri kazanır).
5. **Siparişler değişmez:** sipariş satırları ad kopyası tutar; eski siparişler, PDF'ler eski yazılışla kalır. Fiyat kayıtları `fabric_id` ile bağlı olduğundan dokunulmaz.
6. Birleştirme saf fonksiyon olarak `shared/` altında (girdi: markalar + kayıtlar + seçim; çıktı: yazılacak satırlar + önizleme), tablet store yazımı ve panel yazımı bunu kullanır. Testli: çift, üçlü grup, ikiz kayıt (yeni arşive, eski kalır), arşivli ikiz, tedarikçi alanı doldurma, siparişe dokunulmaması.
7. Eski istemci notu (bilgi, iş değil): birleştirmeden sonra Play'deki eski tablet "Tac" yazarsa sunucu tetiği onu `brandKey` ile "Taç"a bağlar; "Perekor" gibi anahtarı farklı bir yazılış yeniden marka açabilir. Kabul edildi.

## 5. Panel: marka bilgileri
1. Katalog sayfasında "Markalar" sekmesi ya da bölümü (mevcut katalog sekmeleri desenine uy): ad, tedarikçi firma adı, telefon, kayıt sayısı; ada göre.
2. Satıra tıklayınca form: **ad, tedarikçi firma adı, telefon, e-posta, adres, not**. Hepsi isteğe bağlı, ad zorunlu. Kaydet yalnız yönetici.
3. **Ad değiştirme:** yeni ad başka bir markayla "zaten var" ise kaydedilmez, "Bu adla marka var; birleştirmek için Markaları Birleştir'i kullanın." Benzer ise uyarı, kaydedilebilir. Ad değişince o markanın bütün kayıtlarının `brand` metni aynı işlemde yeni ada yazılır (eski istemci metni okur; tetik metin kazanır kuralı yüzünden ayrıca ŞART).
4. Telefon/e-posta biçim denetimi: e-posta varsa `@` içermeli; telefon serbest metin (mevcut müşteri telefonu deseni neyse o). Uydurma kural yok.
5. Tablette marka bilgileri ekranı YOK (sahibi kararı: ayrıntı panelden). Tablet yalnız adla hızlı ekleme (§2) ve birleştirme (§4) yapar.

## 6. Görünüm
- Katalogdaki marka çipleri ve tablolar bugünkü gibi; artık `brand_id` üstünden gruplanabilir ama görünen ad = marka adı. Gruplama değişikliği görünür fark yaratmamalı (tek marka tek çip).
- Arayüz metinleri tam Türkçe, Türkçe karakterli. Piksel sabitli yerleşim yok.

## Testler
- `brand.ts`: "zaten var", "benzer" (5 harf sınırı dahil), şüpheli gruplar, birleştirme planı (§4.6 listesi).
- Tablet: combo davranışı (yeni marka satırı çıkar/çıkmaz, benzer uyarısı), kaydette yeni marka + bağlı kayıt satırları, düzenlemede marka değişimi, birleştirme store yazımı (senkron bekleyen satırları doğru), yetkisiz kullanıcıda düğme yok.
- Panel: form ve birleştirme yazımı (mock gerçek ret davranışını taklit etsin: yönetici dışı ret), ad değişiminde kayıt metinleri.
- Mevcut testler yeşil.

## Kabul (PM)
1. Tablet release APK: yeni kumaşta "dowry" yaz → "Dowry Art" çıkar, "Yeni marka" satırı yok; "Perekorr" benzeri ad → benzer uyarısı; yeni marka ile kayıt → senkron sonrası uzakta tek yeni marka, bağlı.
2. Model önerisi: D8 seçili → mevcut D8 modelleri önerilir.
3. Tablette birleştirme (test firmasında hazırlanmış çiftlerle): önizleme, ikiz uyarısı, Birleştir → uzakta katılan marka `deleted`, kayıtlar taşınmış, ikizin yenisi arşivde; force-stop → aç → aynı.
4. Panelde birleştirme ve marka bilgileri: tedarikçi alanları kaydedilir, tablete iner (DB dökümü); ad değişimi kayıt metinlerine yansır.
5. Bu turdan önceki APK (BB2 sürümü) birleştirme sonrası senkron hatasız; birleşen markanın kayıtları o tablette de yeni adla görünür.
6. Perdecinin gerçek verisine dokunulmaz; birleştirme denemeleri test firmasında.

## Rapor
Commit hash(ler)i, değişen dosyalar, test sayısı (önce → sonra), contract dışı gözlemler.
Commit: `Teslim BC: ...`. Commit öncesi `mobile/`: `npx tsc --noEmit` + `npx jest`; `panel/`: `npm run build` + `npm run lint` temiz.
