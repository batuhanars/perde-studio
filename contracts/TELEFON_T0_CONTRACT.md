# Telefon T0: ölçü ekranı denemesi

**Durum:** TASLAK 2026-12-28. Sahibi yönü onayladı ("telefonda da ölçü alınabilsin, sade bir arayüz ile"); §3 ekran davranışı sahibinin onayını bekliyor. Dev'e devredilmedi.
**Amaç:** sahibi kendi telefonunda birkaç pencere girip "bu rahat" ya da "değil" diyebilsin. Rahat değilse T1'e geçmeden düzeltilir.
**Yayın:** yok. Deneme APK'sı yalnız sahibinin telefonuna kurulur; push edilir ama tablet davranışı değişmez.

## 1. Genel kararlar (T0–T3)
- Ayrı uygulama yok: aynı paket, aynı veri modeli, aynı hesap. Yalnız ekran düzeni sadeleşir.
- **Mod düğmesi yok.** Düzeni cihaz belirler: kısa kenar < 600 dp ise telefon. Karar tek yerde (`src/lib/deviceLayout.ts`), ekran dönünce değişmez.
- Telefon dik, tablet yatay.
- Telefonda ekranda **tek pencere**; veri tarafında pencere sayısı sınırı yok. Telefonda başlanan sipariş tablette tuvalde, tablettekinin hepsi telefonda açılır.
- Sıra: **T0** deneme → **T1** müşteri, sipariş, ölçü, ürün → **T2** fiyat, teklif PDF'i → **T3** anlık bildirim. Perdecilere T2 bitince açılır. Önce Android; iPhone, Apple hesabı açılınca iPad ile birlikte.
- Şimdilik tablet ve panelde kalır: sözleşme ve imza, katalog düzenleme, rapor, ayrıntılı ayarlar.

## 2. T0 kapsamı
Örnek siparişle açılan tek ekran: oda seç, pencereler arasında gez, ölçü yaz, pencere ve parça ekle.

**Kapsam dışı:** müşteri listesi ve diğer ekranların telefon düzeni, ürün ekleme (varsa çizimde görünür), fiyat, PDF, bildirim, oda/pencere silme, not yazma, migration, sunucu, sürüm artırma.

## 3. Ekran (dik)
Yukarıdan aşağı:
1. **Üst satır:** oda adı (dokununca oda listesi alttan açılır, en altta "Oda Ekle"), sağda Geri Al.
2. **Pencere satırı:** "Pencere 2 / 5", iki yanda ok, sağda "Pencere Ekle". Çizimi yana kaydırmak da pencere değiştirir; ilk ve son pencerede başa sarmaz.
3. **Çizim:** seçili pencere, alana sığacak ölçekte. Ölçüye dokununca o alan seçilir ve belirginleşir. Sürükleme, zoom ve ızgara yok.
4. **Parça satırı:** "+ Duvar", "+ Cam".
5. **Tuş takımı:** ekranın altında **sabit**, açılır pencere değil. Üstünde alanın adı ve yazılan değer. Tuşlar tablettekiyle aynı; cm/mt seçimi durur.

**Akış:** `Tamam` değeri yazar ve sıradaki alana geçer: parça genişlikleri soldan sağa, sonra sol yükseklik, sağ yükseklik. Son alandan sonra seçim kalkar, kendiliğinden başka pencereye **geçmez**. Boş girişle `Tamam` saklı değeri korur ve sıradakine geçer; boş alan `?` kalır. `Sil` alanı `null` yapar, alanda kalır. Yeni eklenen pencerede ilk alan seçili gelir.

Yarım yazılmış değer varken başka alana, pencereye ya da odaya geçilirse değer **yazılmaz** (tabletin bugünkü "dışarı dokunma" davranışı). T0'da özellikle denenecek; rahatsız ederse sahibiyle konuşulur.

## 4. Teknik kurallar
- **Mevcut yollar kullanılır:** `measurementStore` eylemleri, `evaluateKeypadInput*`, `WindowFrame` ve `shared/drawing`. Hesap, ayrıştırma, çizim kuralı kopyalanmaz.
- Tuş takımının giriş durumu `NumericKeypad`'den ortak bir hook'a çıkarılır; tabletin açılır kutusu ile telefonun sabit paneli aynı hook'u kullanır. Tablet davranışı değişmez, mevcut testler dokunulmadan geçer.
- `addWindow(baseBoxDp)` pencerenin **tuvaldeki yerini** hesaplar. Telefon kendi kutu genişliğini değil, sabit bir tablet referans genişliğini geçirir; yoksa telefonda eklenen pencereler tablette üst üste biner. Referans `theme/layout.ts`'te adlandırılır, testi yazılır.
- Çok parçalı pencerede çizim ekrandan genişse bütünü sığdırılır, ama ölçü kutularının dokunma alanı 44 dp altına inmez. İkisi birlikte sağlanamıyorsa çizim yatay kayar. Bu durumda pencere yalnız oklarla değişir. 1, 3 ve 6 parça denenir.
- Yön: `app.json` bugün `landscape`. Telefon dik, tablet yatay kalacak şekilde çalışma anında kilitlenir. İlk aday `expo-screen-orientation` (SDK 54 uyumlu sürüm, `npx expo install`; ERESOLVE çıkarsa dur, zorlayarak kurma). **Tablet açılışında dik kare görünmemeli.** Görünüyorsa dur, PM'e yaz.
- Deneme girişi `EXPO_PUBLIC_PHONE_PROTOTYPE` anahtarıyla: açıkken telefonda `/` örnek siparişi açar. Anahtar kapalıyken deneme kodu hiçbir yoldan erişilemez. T1'de bu giriş silinir.
- Deneme APK'sı `EXPO_PUBLIC_AUTH_ENABLED` **kapalı** derlenir: giriş ve senkron yok, buluta hiçbir şey yazılmaz. `.env.local` değişince eski bundle silinir, APK'da proje ref'i **olmadığı** grep'lenir. Derleme bitince `.env.local` geri alınır.
- Yeni dosyalar `src/screens/measurement/phone/`. Piksel sabiti yok; 360–430 dp genişlik ve büyük sistem yazısı bozulmaz.

## 5. Kabul
- [ ] `npx tsc --noEmit` temiz, `npx jest` tamamı geçer
- [ ] Yeni testler: alan sırası (parçasız, tek ve çok parçalı pencere), `Tamam`/boş `Tamam`/`Sil`, cihaz ayrımı, telefonda eklenen iki pencerenin tablette çakışmaması
- [ ] Telefon emülatörü 360 ve 412 dp: 3 odada 6 pencere girilir; force-stop → aç sonrası ölçüler yerinde
- [ ] Virgüllü değer, "180+5", mt seçimi tabletle aynı sonucu verir
- [ ] Tablet emülatörü: açılış, ölçü girişi, zoom, sürükleme öncekiyle aynı; dik kare yok
- [ ] Sahibi kendi telefonunda dener: tek elle yazılıyor mu, çizim okunuyor mu, sıradakine geçiş hız kazandırıyor mu

## 6. T1'den önce cevaplanacak
- Aynı siparişe telefondan ve tabletten yazma: düzenleme tutuşu (panel ↔ tablet) iki uygulama arasında da doğru çalışıyor mu? İnternetsizken iki cihaz aynı siparişi değiştirirse ne oluyor? Önce denenir, sonra T1 yazılır.
- Play: telefonlara açık mı, mağaza metni "Android tabletler için" diyor; site ve gönderi metinleri T2 ile birlikte değişir.
