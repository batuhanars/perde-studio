import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { orderBadge } from '../../../domain/order';
import type { Order, OrderBadgeTone } from '../../../domain/order';

interface OrderStatusBadgeProps {
  order: Pick<Order, 'status' | 'lockedAt' | 'rooms'>;
}

/**
 * Dört durum, dört görünüm (Rozet Rail R1; metin ve öncelik `orderBadge`de).
 * Mevcut token'lar, yeni renk yok:
 * - `completed` (Tamamlandı): `primary-light` zemin, `primary-border`, `primary-dark` (tasarım s.2).
 * - `missing` (Eksik ölçü var): `eksik-bg-alt`, `eksik-border`, `eksik-dark` (`MissingPill` ailesi).
 * - `measuring` (Ölçü alınıyor): beyaz zemin, `primary-border`, `primary` (dolgusuz teal; süren iş).
 * - `draft` (Taslak): `surface-alt`, `line-soft`; metin `#5A6A6B` palette'te adlı
 *   karşılığı olmayan değer, ikinci kullanım yeri yok, ham hex kalır.
 */
const TONE_CLASS: Record<OrderBadgeTone, { box: string; text: string }> = {
  completed: { box: 'border-primary-border bg-primary-light', text: 'text-primary-dark' },
  missing: { box: 'border-eksik-border bg-eksik-bg-alt', text: 'text-eksik-dark' },
  measuring: { box: 'border-primary-border bg-white', text: 'text-primary' },
  draft: { box: 'border-line-soft bg-surface-alt', text: 'text-[#5A6A6B]' },
};

export function OrderStatusBadge({ order }: OrderStatusBadgeProps) {
  const badge = orderBadge(order);
  const tone = TONE_CLASS[badge.tone];

  return (
    <View className={`self-start rounded-full border px-3 py-1.5 ${tone.box}`}>
      <AppText variant="body" className={`font-sans-bold text-sm ${tone.text}`}>
        {badge.label}
      </AppText>
    </View>
  );
}
