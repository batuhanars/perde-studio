# Telefon T0: ölçü ekranı

> **Yerine geçen (2026-12-29):** `ANDROID_TELEFON_CONTRACT.md`. Buradaki turlar geçersiz.

> **ASKIDA (2026-12-28, sahibi kararı):** telefonda ölçü şimdilik yok; telefon, panelin takip + bildirim görünümü olacak (prototip `design/telefon/takip-prototip.html`). T0 kodu anahtar kapalı durur, T1–T4 başlatılmaz. Son iki değişiklik (dolu ölçü atlanır, tuş takımı kapatılır) testli, cihazda denenmedi.

**Durum:** 2026-12-28, sahibi ekranları prototipte onayladı ("şu anki yapı gayet içime sindi, kod tarafına başlayalım mı"). Kod bitti, PM denetimi geçti; sahibinin telefonunda deneme bekliyor.
**Ekran referansı:** `design/telefon/prototip.html` (tarayıcıda 360 ve 412 px genişlikte açılır). Davranış ve düzen oradan; çelişirse bu belge kazanır. **Prototipin kodu kopyalanmaz**, hesapları ve kuralları sadeleştirilmiştir; doğru kaynak `shared/` ve store.
**Amaç:** çizim gerçek telefonda akıcı mı, tek elle ölçü yazılıyor mu? En riskli ekran bu, o yüzden ilk.
**Yayın:** yok. Deneme APK'sı yalnız sahibinin telefonuna kurulur; push edilir ama tablet davranışı değişmez.

## 1. Genel kararlar (bütün turlar)
- Ayrı uygulama yok: aynı paket, aynı veri modeli, aynı hesap. Yalnız ekran düzeni sadeleşir.
- **Mod düğmesi yok.** Düzeni cihaz belirler: kısa kenar < 600 dp ise telefon. Karar tek yerde (`src/lib/deviceLayout.ts`), ekran dönünce değişmez.
- Telefon dik, tablet yatay. Üst satır güvenli alanın (saat, çentik) altından başlar.
- Telefonda ekranda **tek pencere**; veri tarafında pencere sayısı sınırı yok. Telefonda başlanan sipariş tablette tuvalde, tablettekinin hepsi telefonda açılır.
- **Çizim yalnız görüntüdür:** ölçü kutuları dokunulur, perde çizimden seçilmez.
- **Başlık düzeni her ekranda aynı:** solda geri (ana ekranlarda menü), ortada ad + alt satır, sağda tek düğme.
- **Teklif ve föy telefonda da aynı A4:** `shared/documents` olduğu gibi kullanılır, telefona özel belge yazılmaz.
- **Telefonda olmayanlar (sahibi):** Firma Bilgileri ve Sözleşme Metni ayarları (bir kez yapılır, uzun yazı işidir; tablet ve panelde kalır), Rapor. PM önerisi: sözleşme/imza, sipariş föyü, aksesuar ve takvim de ilk sürümde yok.
- Tablette satırda madde yazma (prototipte beğenildi) ayrı iş, bu turlara girmez.

## 1b. Turlar (her biri kendi contract'ıyla)
| Tur | İş |
|---|---|
| **T0** | Ölçü ekranı (bu belge) |
| **T1** | Ürünler sekmesi: ürün ekleme, ürün sayfası (Ölçü, Kumaş/Model, Tür, Pile, Fiyat, Seçenekler), kumaş seçme ekranı (arama, marka, son kullanılanlar, yeni kayıt) |
| **T2** | Menü, müşteriler, müşteri detayı, İş Özeti, kapora/ödeme, kilit, teklif ve föy önizleme + paylaşma |
| **T3** | Katalog, Ürün Takibi, Arşiv, Ayarlar (Pile Türleri, Türler, Kumaş Payı, Bildirimler, Hesap) |
| **T4** | Anlık bildirim |

Perdecilere **T3 bitince** açılır. Önce Android; iPhone, Apple hesabı açılınca iPad ile birlikte.

## 2. T0 kapsamı
Örnek siparişle açılan tek ekran: oda seç, pencereler arasında gez, ölçü yaz, pencere ve parça ekle, çizimi büyüt ve gez.

**Kapsam dışı:** Ürünler sekmesi (varsa ürünler çizimde görünür), Özet düğmesi, müşteri listesi ve diğer ekranlar, fiyat, PDF, bildirim, oda/pencere silme, not yazma, migration, sunucu, sürüm artırma. Olmayan düğme pasif gösterilmez, hiç çizilmez.

## 3. Ekran (dik)
Yukarıdan aşağı:
1. **Üst satır:** müşteri adı, altında iş numarası. (T1/T2'de geri oku ve sağda Özet gelir.)
2. **Pencere satırı:** solda oda adı (dokununca oda listesi alttan açılır: pencere ve eksik sayısı, en altta "Oda Ekle"), sağda "‹ Pencere 2/5 ›" ve pencere ekleyen "+".
3. **Çizim:** küçük tuval, kalan yüksekliği doldurur.
   - Ölçü kutusuna dokununca alan seçilir ve belirginleşir.
   - İki parmakla büyür, tek parmakla gezilir; çift dokunma yakınlaştırır ya da sığdırır. Büyükken "Sığdır" düğmesi görünür.
   - Alan seçilince görüntü o kutuya kayar; kutu küçükse dokunulabilir boya büyür.
   - Çizim sığmışken yana kaydırmak pencere değiştirir; ilk ve son pencerede başa sarmaz.
   - Sol altta **Geri Al**, yalnız geri alınacak işlem varken.
4. **Parça satırı:** "+ Duvar", "+ Cam", sağda "Toplam en 225 cm" (eksik parça varsa `?`).
5. **Tuş takımı:** altta **sabit**, açılır pencere değil. Üstünde alanın adı, yazılan değer, parçada "Parçayı Sil", cm/mt. Tuşlar tablettekiyle aynı. Alan seçili değilken gizlenir, çizim büyür.

**Akış:** `Tamam` değeri yazar ve sıradaki alana geçer (`measureTabOrder` sırası, pencere içinde: parçalar soldan sağa, sol yükseklik, sağ yükseklik). Son alandan sonra seçim kalkar, kendiliğinden başka pencereye **geçmez** (T1'de Ürünler sekmesi açılır). Boş girişle `Tamam` saklı değeri korur ve sıradakine geçer; boş alan `?` kalır. `Sil` alanı `null` yapar, alanda kalır. Saklı değer soluk görünür, yazmaya başlayınca yerini alır. Yeni pencerede ilk alan seçili gelir.

Yarım yazılmış değer varken başka alana, pencereye ya da odaya geçilirse değer **yazılmaz** (tabletin bugünkü "dışarı dokunma" davranışı). Sahibinin denemesinde özellikle bakılır.

## 4. Teknik kurallar
- **Mevcut yollar kullanılır:** `measurementStore` eylemleri, `evaluateKeypadInput*`, `WindowFrame` ve `shared/drawing`. Hesap, ayrıştırma, çizim kuralı kopyalanmaz.
- Tuş takımının giriş durumu `NumericKeypad`'den ortak bir hook'a çıkarılır; tabletin açılır kutusu ile telefonun sabit paneli aynı hook'u kullanır. Tablet davranışı değişmez, mevcut testler dokunulmadan geçer.
- `addWindow(baseBoxDp)` pencerenin **tuvaldeki yerini** hesaplar. Telefon kendi kutu genişliğini değil, sabit bir tablet referans genişliğini geçirir; yoksa telefonda eklenen pencereler tablette üst üste biner. Referans `theme/layout.ts`'te adlandırılır, testi yazılır.
- Yakınlaştırma ve gezme için önce mevcut `useCanvasViewport` / `viewportMath` denenir; ikinci bir hareket mantığı yazılmaz. Uymuyorsa neden uymadığı PM'e yazılır.
- Çok parçalı pencere önce bütün sığar; ölçü kutusu seçildiğinde dokunma alanı 44 dp altında kalmaz. Hareketten hemen sonraki ilk dokunuş kaybolmamalı. 1, 3, 7 ve 12 parça denenir.
- Yön: `app.json` bugün `landscape`. Telefon dik, tablet yatay kalacak şekilde çalışma anında kilitlenir. İlk aday `expo-screen-orientation` (SDK 54 uyumlu sürüm, `npx expo install`; ERESOLVE çıkarsa dur, zorlayarak kurma). **Tablet açılışında dik kare görünmemeli.** Görünüyorsa dur, PM'e yaz.
- Deneme girişi `EXPO_PUBLIC_PHONE_PROTOTYPE` anahtarıyla: açıkken telefonda `/` örnek siparişi açar. Anahtar kapalıyken deneme kodu hiçbir yoldan erişilemez. T2'de müşteri ekranı gelince bu giriş silinir.
- Deneme APK'sı `EXPO_PUBLIC_AUTH_ENABLED` **kapalı** derlenir: giriş ve senkron yok, buluta hiçbir şey yazılmaz. `.env.local` değişince eski bundle silinir, APK'da proje ref'i **olmadığı** grep'lenir. Derleme bitince `.env.local` geri alınır.
- Yeni dosyalar `src/screens/measurement/phone/`. Piksel sabiti yok; 360–430 dp genişlik ve büyük sistem yazısı bozulmaz.

## 5. Kabul
- [x] `npx tsc --noEmit` temiz, `npx jest` tamamı geçer
- [x] Yeni testler: alan sırası (parçasız, tek ve çok parçalı pencere), `Tamam`/boş `Tamam`/`Sil`, cihaz ayrımı, telefonda eklenen iki pencerenin tablette çakışmaması
- [x] Telefon emülatörü 360 ve 412 dp: 3 odada 6 pencere girilir; force-stop → aç sonrası ölçüler yerinde
- [x] Virgüllü değer, "180+5", mt seçimi tabletle aynı sonucu verir
- [x] Büyütme ve gezme sırasında kare süresi ölçülür (7 ve 12 parça, ürünlü pencere); takılma varsa sayı ile yazılır
- [x] Tablet emülatörü: açılış, ölçü girişi, zoom, sürükleme öncekiyle aynı; dik kare yok
- [ ] Sahibi kendi telefonunda dener: tek elle yazılıyor mu, çizim okunuyor mu, iki parmakla büyütme akıcı mı, sıradakine geçiş hız kazandırıyor mu

**PM denetimi 2026-12-28:** tsc temiz, jest 3472/3472; tablet emülatörü (1.0.36, üstüne kurulum, veri yerinde): açılışta dik kare yok, 180+65=245, boş Tamam korur, Sil `?`, zoom, gezdirme, Sığdır eskisi gibi. Pencere sürüklemek denenmedi (kod değişmedi). Kare süresi emülatörde p50 23 ms, p90 44 ms, parça sayısından bağımsız; karar gerçek telefonda.
**Kabul edilen sapmalar:** `useCanvasViewport` isteğe bağlı seçeneklerle genişledi; ayrı route yok; yerleşim referansı 270 dp; telefonda durum çubuğu görünür.
**T1/T2'ye notlar:** sığmış görünümde dolu ölçü kutuları küçük (3 parçada ~29×21 dp, 12 parçada ~16×14 dp), sahibinin denemesine göre ele alınır. Telefonda açılışta ~0,3 sn yatay görüntü, T2. Dar fonda etiket "FO…", T1. Tuş takımı toplamı noktayla yazıyordu, ortak kodda düzeltildi.

## 6. Sonraki turlardan önce cevaplanacak
- **Firma adı boşsa** belge basılamıyor ve telefonda o ayar yok. PM önerisi: telefon, belge açılırken yalnız firma adını tek kutuyla sorar. T2 contract'ında sahibine sorulur.
- ~~Aynı siparişe iki cihazdan yazma~~ **2026-12-28 kapandı** (`contracts/TUTUS_KISI_CONTRACT.md`): aynı hesabın cihazları birbirini engellemez, son yazan kalır (pencere satırı bütün gider). Telefon tutuşta `tablet` türüyle girer; ayrı tür T2'de konuşulur.
- Play: telefonlara açık mı, mağaza metni "Android tabletler için" diyor; site ve gönderi metinleri perdecilere açılırken değişir.
