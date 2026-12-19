/**
 * Pencere kutusunun en-boy oranı (G3, contract §7e). Tasarımın referans
 * çerçevesi 320px genişlik / 250px gövde yüksekliğinde çizilmişti (satır
 * 111, 130). Bu oran gerçek bir ölçüden değil, tasarımın görsel oranından
 * geliyor — `windowBox` ile birlikte DEV kararı.
 *
 * **Pencere kutusu ölçekli DEĞİLDİR** (contract §7e: "pencereler birbirine
 * göre ölçeklenmez"). Girilen yükseklikler kutunun boyunu değiştirmez;
 * gerçek oran yalnız pencerenin İÇİNDE, parça genişlikleri arasında
 * uygulanır (F0-5). G5b'de yükseklik verisi geldi ama bu kural değişmedi.
 *
 * **Payda G5b'de 250 → 340 oldu.** 250 tasarımın yalnız GÖVDE yüksekliğiydi;
 * oysa oran kutunun tamamına uygulanıyor ve kutu gövdenin üstünde toplam
 * genişlik etiketini (~30), sayı satırını (`NUMBER_ROW_HEIGHT`) ve üst kenar
 * parçalarını (11) da taşıyor. Gövde yüksekliği 250 sayılınca bu üç şerit
 * gövdenin payından yeniyordu ve cihazda pencere basık çıkıyordu (G5b
 * doğrulamasında görüldü). 340 = 30 + 49 + 11 + 250, tasarımın kendi
 * şeritlerinin toplamı.
 *
 * Pay 320 değil 390: `windowBox` artık yükseklik sütununu da kapsıyor.
 *
 * Sütunun kendi genişliği burada DEĞİL, `HeightColumn`da
 * (`HEIGHT_COLUMN_WIDTH`) tanımlıdır ve bilinçli olarak **oran değil sabit
 * dp**'dir: içinde F0-10'un 44dp dokunma hedefi var, o hedef ekran
 * genişliğiyle küçülemez. `WindowFrame` çizim alanını `boxWidth` eksi o
 * sabit olarak hesaplar — oranla bölseydi dar tablette sütun ölçü kutusunu
 * taşırdı.
 */
export const WINDOW_BOX_ASPECT_RATIO = 390 / 340;

/**
 * Referans pencere kutusu genişliği (dp birimi, tasarımın 390'ı; tablette `LAYOUT.windowBox.ratio` bunun 1366'ya oranı).
 * Tablet ekranın gerçek kutu genişliğini verir; panel bunu bilmez, yeni pencere yerleşimi için bu referansı kullanır (Web D4b).
 */
export const REFERENCE_WINDOW_BOX_DP = 390;

/**
 * Seçim çerçevesinin kutu kenarlarından taşma payı (G5a, contract §7l-3) — tasarımdan
 * (`Perde Olcu Ekrani.dc.html` satır 234: `left:-20px;top:-40px;right:-20px;bottom:-30px`, 400px genişlikli referans
 * kutuda). Pay ASİMETRİK; oran olarak tutulur, `boxWidth` ile çarpılır. Tablet (`theme/layout`) ve panel aynı kaynaktan okur (Web D6).
 */
export const SELECTION_INSET_RATIO = {
  left: 20 / 400,
  right: 20 / 400,
  top: 40 / 400,
  bottom: 30 / 400,
} as const;
