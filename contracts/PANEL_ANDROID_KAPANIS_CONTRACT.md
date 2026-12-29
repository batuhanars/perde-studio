# Android telefonda panelin telefon görünümü kapanır (AK, sahibi onayı 2026-12-29)

Uygulama Play'de yayında (1.0.40), aynı işi panel de yapınca bildirim iki kez geliyor. Yalnız `panel/`; `mobile/`, `supabase/` değişmez.

**Kimde:** Android telefon (`usePanelView`daki kısa kenar kuralı + Android). Android tablet, iPhone, iPad, bilgisayar ve firmasız yönetici değişmez. Karar tek yerde verilir, ekranlar cihaz okumaz.

## Davranış
- Firma ekranları (`companyOnly` ve ana sayfa; "Tam Panel" dahil) yerine tek ekran. Onaylı metin:
  - **Perde Studio artık Android uygulamasıyla**
  - İşlerinizi, takviminizi ve ölçülerinizi telefonunuzdaki uygulamadan takip edin. Aynı e-posta ve parolayla giriş yapın, kayıtlarınız hazır.
  - Düğme **Google Play'den İndir** (`PLAY_URL`), bağlantı "Hesap ve paket işlemleri" (`/account`). Çıkış Yap erişilebilir kalır.
- **Açık kalanlar:** kayıt, giriş, parola sıfırlama, Hesabım, Paketler, ödeme, Ödemelerim, Destek, yönetici sayfaları (`requiresAdmin`). Bunlarda kapanan ekranlara giden sekme ve düğme (alt sekmeler, zil, "Tam Panel") görünmez; geri yolu bu tek ekrana döner.
- Eski bildirimden ya da kayıtlı adresten gelen kapanmış ekran bağlantısı da tek ekrana düşer; hata ya da boş sayfa çıkmaz.
- **Gönderilmemiş ölçü kaybolmaz:** cihazda yazılmamış ölçü varsa ekranda "Bu telefonda gönderilmemiş ölçünüz var." ve "Ölçüyü Aç"; yalnız o işin ölçü ekranı, taslak gönderilene ya da kullanıcı silene kadar açılır.
- **Bildirim kaydı:** sunucudaki kayıt cihaz türünü tutmaz, topluca silinemez (bilgisayar ve iPhone kayıtları da gider). Android telefon paneli oturum açıkken ilk açtığında `unsubscribeDevice` çalışır: kendi kaydı silinir. İnternet yoksa sonraki açılışta yeniden denenir; ekranı bekletmez. Açık kalan sayfalarda yeniden abone olunmaz, "Bildirimleri açın" ve "Ana Ekrana Ekle" görünmez.

## Kabul
- [ ] `npm run build`, `npm run lint`; mock ile Android telefon, Android tablet, iPhone, iPad, bilgisayar kimlikleri; açık/koyu; 360 px
- [ ] Yeni kayıt akışı Android telefonda uçtan uca; ödeme sayfası; yönetici sayfası; eski bildirim adresi
- [ ] Taslak varken ve gönderildikten sonra; bildirim kaydı silme, internet kesikken yeniden deneme
- [ ] Android dışındaki kimliklerde önce/sonra piksel aynı
- [ ] PM: yayın; sahibi kendi telefonunda Chrome'dan bakar

## Çalışma kuralı
Dev push ETMEZ, canlı buluta bağlanmaz, `.env*` ve `mobile/` dosyalarına dokunmaz, yeni paket eklemez. Contract dışı ihtiyaçta dur, yaz.
