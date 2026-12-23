import { useAccountReadOnly } from '../../../store/authStore';
import { NotificationBell } from '../../notifications/NotificationBell';
import { ScreenTopBar } from '../../shell/ScreenTopBar';

interface CustomersTopBarProps {
  onAddCustomer: () => void;
}

/**
 * Müşteri listesinin üst şeridi (Sipariş Akışı contract §7a): solda başlık,
 * sağda "+ Yeni Müşteri". Görünüm `ScreenTopBar`da (Fiyat Tur P2).
 *
 * **Çevrimdışı rozeti ÇİZİLMEZ** (contract: "senkron Faz 2").
 */
export function CustomersTopBar({ onAddCustomer }: CustomersTopBarProps) {
  const readOnly = useAccountReadOnly(); // salt okunur hesap: "Yeni Müşteri" yok (W5b)
  return (
    <ScreenTopBar
      title="Müşteriler"
      actionLabel="Yeni Müşteri"
      onAction={readOnly ? undefined : onAddCustomer}
      aside={<NotificationBell />} // salt okunur hesapta da görünür
    />
  );
}
