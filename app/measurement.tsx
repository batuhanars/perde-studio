import { MeasurementScreen } from '../src/screens/measurement/MeasurementScreen';

/**
 * Ölçü ekranı artık kendi route'unda (Sipariş Akışı Tur 1b, contract §3:
 * "Ölçü ekranına uygulamanın içinden gidilmez... ölçü ekranının kendi
 * route'u derin bağlantıyla açılabilir kalsın"). Tur 1c'ye kadar hiçbir
 * ekrandan buraya link YOK — geçici bir "ölçüye git" düğmesi bilerek
 * konmadı. PM doğrulaması deep link ile yapılır (`adb shell am start -a
 * android.intent.action.VIEW -d "perdeapp://measurement"` — şema
 * `app.json`'daki `expo.scheme`, ya da `npx uri-scheme open`).
 *
 * Sipariş bağlamına gerçek anlamda girmesi (müşteri/sipariş verisi,
 * contract §8) Tur 1c'nin işi; o zaman bu route muhtemelen sipariş id'si
 * taşıyan parametrik bir yola dönüşecek (`app/index.tsx`'in Tur 0'daki eski
 * notu `app/order/[id].tsx` diye spekülasyon yapmıştı) — isim burada
 * BİLEREK o kararı önceden almıyor, PM'in Tur 1c contract ekinin işi.
 */
export default function Measurement() {
  return <MeasurementScreen />;
}
