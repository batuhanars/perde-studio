import { CustomersScreen } from '../src/screens/customers/CustomersScreen';

/**
 * Müşteri listesi route'u (Sipariş Akışı Tur 1a, contract §5 girişi: "hangi
 * ekran kök olacak" kararı bu turun işi değil). Kök route (`app/index.tsx`)
 * Ölçü Ekranı olarak kalıyor; bu ekran kendi yolunda (`/customers`) yaşıyor,
 * iki ekran arasında henüz bir geçiş/bağlantı YOK — o Tur 1b'nin işi.
 */
export default function Customers() {
  return <CustomersScreen />;
}
