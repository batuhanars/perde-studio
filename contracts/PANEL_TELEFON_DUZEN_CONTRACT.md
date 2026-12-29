# Panel telefon görünümü: uygulamanın düzeni (sahibi onayı, 2026-12-29)

Panelin telefon ("sade") görünümü Android uygulamasının yeni düzenine uyar. Asıl kullanıcı iPhone. Kaynak davranış: `mobile/src/screens/phone/**`; görünüş örneği `contracts/play/img/telefon/`. `PANEL_SADE_CONTRACT.md` geçerli kalır; çeliştiği yerde bu belge kazanır.

**Değişmeyen:** bilgisayar görünümü ve tam panel (ortak bileşende davranış farkı olmaz), veri yolları, yetkiler, salt okunur kuralları, `shared/` hesapları. Yeni ürün kuralı yazılmaz. Sözleşme imzası bu işte YOK. Yeni paket yok.

## PS1 — Kabuk ve Bugün
1. **Sekmeler:** Bugün, İşler, Takvim, Ürünler, Rapor. Bildirimler sekmesi kalkar; `/notifications` sayfası durur, geri düğmesi alır.
2. **Başlık:** beş sekme ekranında sağda zil (okunmamış sayısı, `/notifications`) ve dişli (hesap menüsü). Avatar ve başlıktaki Yeni İş düğmesi kalkar. Hesap menüsünün içeriği aynı kalır.
3. **Bugün'de sağ altta +** (`PhoneFab` davranışı): Yeni İş, Randevu Ekle. Alt çubuğun ve güvenli alanın üstünde durur, son satırı örtmesin diye listede pay bırakılır. Yetki yoksa çizilmez.
4. **Bölümler** (`CollapsibleSection`, `AgendaSections` davranışı): Randevular (measure, install), Gelecek Ürünler (arrival), Diğer (other), Yaklaşan Teslimler, Alacaklar. Başlıkta sayı; geciken ya da ürünü eksik teslim varsa sayı uyarı renginde. Boş grup çizilmez; kayıt yoksa ya da okunamadıysa Randevular durumu yazar. Alacak toplamı bölümün içindedir (kapalıyken görünmez). Açık/kapalı seçimi cihazda saklanır, okunamazsa hepsi açıktır; Bugün ve Takvim ayrıdır.
5. **Randevu penceresi:** telefon formu (Ölçü/Montaj, tarih, saat, müşteri, not) ve ayrıntıda Düzenle, Yapıldı/Geri Al, Sil. Kayıt mantığı `CalendarEntrySheet`tekiyle ORTAK olur (composable'a alınır, tam panel aynı composable'ı kullanır). Diğer iki türdeki kayıt açılınca değiştirilebildiği alanlar uygulamadakiyle aynıdır. `?entry=` bildirim yolu çalışmaya devam eder.
6. **İşler:** listenin üstünde kesik çizgili "+ Yeni İş" (yetki varsa).

## PS2 — Takvim
Hafta şeridi (kayarak hafta değişir, kayıt ya da teslim olan günde nokta, başlıktan tarih seçme, "Bugün"), "+ Randevu Ekle", seçili günün adı, PS1'deki gruplar ve Teslimler. Rota mevcut takvim rotası (`light: 'screen'`), tam panel takvimi değişmez. Takvim bildirimleri sade görünümde bu güne götürür (`?day=&entry=`).

## PS3 — İşler, Ürünler, iş sayfası, ölçü
İşler: durum grupları uygulamadaki gibi (`groupJobs`, açılır kapanır; arama ya da süzgeçte düz liste). Ürünler: süzgeç çipleri tek satır, yana kayar. İş sayfası ve ölçü ekranı uygulamayla yan yana konur, fark listesi PM'e yazılır; PM onaylamadan bu iki ekranda değişiklik yapılmaz.

## PS4 — İş sayfası, ölçü, küçük düzeltmeler (sahibi onayı, 2026-12-29)
**İş sayfası** (örnek `mobile/src/screens/phone/job`)
1. Tamamlanmış, iptal, salt okunur ya da başkasının tuttuğu işte oda varsa "Ölçü" düğmesi durur; ölçü ekranı salt okunur açılır, üstte nedenini yazan şerit. Arşivdeki işte uygulamadaki gibi düğme yok. Tutuş sonradan alınırsa mevcut uyarı ve "Sürdür" çalışır, yazılmamış taslak kaybolmaz.
2. Yazılamayan hesapta ve arşivdeki işte ödeme, teslim, ürün durumu düğmeleri uygulamadaki kurallarla (`writable`, `frozen`). Yalnız telefon görünümü; tam panelde aynı eksik varsa rapora yaz.
3. Ödeme, belge ve teslim satırlarında uygulamadaki ikonlar.
4. Teslim tarihi "Değiştir" düğmesi ve penceresi olmadan satırın içinden seçilir ve temizlenir.
5. Tamamlanmış işteki düğme uygulamadaki gibi: "İşi Düzenlemeye Aç", tam genişlik, çerçeveli. Onay metinleri ve kural (`OrderUnlock`) değişmez; tam panelin düğmesi aynı kalır.

**Ölçü** (örnek `mobile/src/screens/phone/measure`)
6. Ürün çipi her dokunuşta yeni ürün ekler ve ürün sayfasını açar; çipten silme kalkar (silme ürün sayfasında). Uygulamanın eklemediği durumlar aynen geçerli.
7. Perde satırında ölçü · kumaş/model ve sağda tutar.
8. Duvar/cam parçasını sola (yukarı) taşıma.
9. Oda düzenleme penceresinin başlığı "Adını Değiştir".

**Küçük**
10. Ürünler: ilk seçimde liste zıplamaz, art arda dokunuş doğru satıra gider.
11. İşler: hiç iş yoksa "Henüz iş yok. Yeni İş ile ilk işinizi açın."; salt okunurda yalnız "Henüz iş yok.".

## Kabul (her adım)
- [ ] `npm run build` ve `npm run lint` temiz; `shared/` değiştiyse `mobile` tsc + jest
- [ ] Mock veriyle 320, 360, 390 px, açık ve koyu: taşma ve konsol hatası yok; dokunma alanı ≥ 44 px, giriş yazısı ≥ 16 px
- [ ] Boş firma, salt okunur, pasif hesap, takvim okunamadı
- [ ] Geri tuşu/kaydırma önce pencereyi kapatır
- [ ] 1440 px ve 390 px daraltılmış bilgisayar penceresi: önce/sonra aynı
- [ ] PM denetimi, sonra yayın; sahibinin telefonunda bakış

## Çalışma kuralı
Dev push ETMEZ, canlı buluta bağlanmaz (mock mod), `.env*` dosyalarına dokunmaz, `mobile/` koduna dokunmaz. Kod İngilizce, metin Türkçe ve `locales`tan. Contract dışı ihtiyaçta dur, yaz.
