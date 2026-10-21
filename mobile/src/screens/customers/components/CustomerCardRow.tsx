import { memo } from 'react';
import { View } from 'react-native';

import type { Customer } from '../../../domain/customer';
import type { CustomerOrderStats } from '../../../domain/order';
import type { ArchiveRecordActions } from '../../archive/ArchiveMenuButton';
import { CustomerCard } from './CustomerCard';

interface CustomerCardRowProps {
  customers: Customer[];
  /** Kart genişliği — liste genişliğinden BİR KEZ hesaplanır (`CustomersScreen`, H2-c). */
  cardWidth: number;
  /** Müşteri id → sayaçlar (H2-d); siparişi olmayan müşteri haritada yoktur. */
  stats: ReadonlyMap<string, CustomerOrderStats>;
  onPressCustomer: (id: string) => void;
  /** Arşiv ekranında verilir: kartlar açılmaz, ⋮ → "Arşivden Çıkar" / "Kalıcı Olarak Sil" (Arşiv Arama A-e, Teslim D-c). */
  archiveActions?: ArchiveRecordActions;
}

/**
 * Kart ızgarasının bir satırı (Arama Hızı H2-a): satırdaki kart sayısı
 * (1 ya da 2) üst katmanda hesaplanır, kartlar `gap-3` aralıkla dizilir.
 * Eski `flex-wrap` ızgarasıyla aynı görünüm; tek kartlı son satır sola yaslıdır.
 */
export const CustomerCardRow = memo(function CustomerCardRow({
  customers,
  cardWidth,
  stats,
  onPressCustomer,
  archiveActions,
}: CustomerCardRowProps) {
  return (
    <View className="flex-row gap-3">
      {customers.map((customer) => {
        const own = stats.get(customer.id);
        return (
          <CustomerCard
            key={customer.id}
            customer={customer}
            width={cardWidth}
            orderCount={own?.orderCount ?? 0}
            lastOrderDate={own?.lastOrderDate ?? null}
            onPress={onPressCustomer}
            archiveActions={archiveActions}
          />
        );
      })}
    </View>
  );
});
