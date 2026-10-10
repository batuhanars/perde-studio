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
  return <ScreenTopBar title="Müşteriler" actionLabel="Yeni Müşteri" onAction={onAddCustomer} />;
}
