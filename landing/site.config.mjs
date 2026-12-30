// Site genelinde sabitler. Yer tutucular (sahibinden deger gelene kadar gecici) burada durur;
// hukuki metinlerdeki {{...}} alanlari derleme aninda bu degerlerle doldurulur (scripts/build-legal.mjs).
export const site = {
  name: 'Perde Studio',
  url: 'https://perdestudio.com.tr',
  // Ana sayfa meta aciklamasi; JSON-LD SoftwareApplication.description ayni metni kullanir.
  description:
    'Perde Studio, pencere ölçüsünü kağıt yerine tablette almanızı sağlar. Ölçüyü girersiniz, pencere çizimi kendiliğinden oluşur; teklif, imalat föyü ve sözleşme hazır.',
  // Web panel girisi (ust cubuktaki Giris Yap).
  panelUrl: 'https://panel.perdestudio.com.tr/',
  // Play yayina girince true yapilir; false iken ana sayfada 'Yakinda' rozeti gorunur.
  playLive: true,
  playUrl: 'https://play.google.com/store/apps/details?id=com.perdestudio.app',
  // Hukuki metin (contracts/landing) degisince burasi da degismeli: site yalniz landing/ degisince yayinlanir.
  tarih: '26 Aralık 2026',
  /** Yalnız gizlilik politikasının son güncelleme tarihi. */
  tarihGizlilik: '29 Aralık 2026',
  /** Yalnız KVKK metninin son güncelleme tarihi. */
  tarihKvkk: '29 Aralık 2026',
  // PM yayindan once doldurur:
  ilIlce: 'Uşak/Merkez',
  il: 'Uşak',
  iletisim: 'iletisim@perdestudio.com.tr',
  // Panelde kayit sayfasi (ucretsiz deneme dugmesi).
  signupUrl: 'https://panel.perdestudio.com.tr/signup',
  // Tanitim videosu; panelde ayni baglanti panel/src/lib/appLinks.ts VIDEO_URL.
  videoUrl: 'https://youtu.be/jwnAxM6tjeU',
  // Telefon bolumunun basladigi yer (saniye).
  videoPhoneUrl: 'https://youtu.be/jwnAxM6tjeU?t=80',
  // Paketler: fiyatin asil kaynagi panel (Yonetici > Ayarlar). Orada degisince burasi da elle degisir.
  // Deneme suresinin asil kaynagi da panel (Yonetici > Ayarlar > Deneme).
  trialLabel: '3 ay',
  // Acilis kampanyasi: ilk 100 firma dolunca null yapilir, trialLabel '30 gün' olur, panelde deneme 30 gune iner,
  // panel/src/lib/campaign.ts (yonetim sayaci) null yapilir.
  campaign: {
    title: 'İlk 100 perdeciye açılış kampanyası',
    text: '3 ay ücretsiz kullanın, sonrasında 1 yıl boyunca fiyatınız artmasın.',
  },
  plans: [
    { name: 'Aylık', price: 600, period: 'ay', highlight: null },
    { name: 'Yıllık', price: 6000, period: 'yıl', highlight: '12 ay kullanın, 10 ay ödeyin' },
  ],
  planFeatures: [
    'Sınırsız sipariş',
    'Ölçüden otomatik pencere çizimi',
    "Teklif, imalat föyü ve sözleşme PDF'i",
    'Tablet, telefon ve web panel',
    'Verileriniz bulutta yedekli',
  ],
  // Referanslar: logo gelince yalniz `logo` alani dolar (public/ altindaki yol, ornek '/refs/diamond.png').
  references: [{ name: 'Diamond Perde Tasarım', city: 'Uşak', logo: '/references/diamond-perde-tasarim.png' }],
}
