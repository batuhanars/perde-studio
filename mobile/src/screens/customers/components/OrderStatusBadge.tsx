import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { orderBadge } from '@shared/domain/order';
import type { Order, OrderBadgeTone } from '@shared/domain/order';

interface OrderStatusBadgeProps {
  order: Pick<Order, 'status' | 'lockedAt' | 'completedAt' | 'rooms'> & Partial<Pick<Order, 'cancelledAt' | 'onHoldAt'>>;
}

/**
 * Her durumun bir görünümü (Rozet Rail R1; metin ve öncelik `orderBadge`de).
 * Mevcut token'lar, yeni renk yok:
 * - `completed` (Tamamlandı): `primary-light` zemin, `primary-border`, `primary-dark` (tasarım s.2).
 * - `approved` (Onaylandı, MT): dolu teal, beyaz metin.
 * - `onHold` (Beklemede, BO1): mevcut mor `plise` ailesi.
 * - `missing` (Eksik ölçü var): `eksik-bg-alt`, `eksik-border`, `eksik-dark` (`MissingPill` ailesi).
 * - `measuring` (Ölçü alınıyor): beyaz zemin, `primary-border`, `primary` (dolgusuz teal; süren iş).
 * - `cancelled` (İptal, Teslim Revize BE): mevcut "pasif" gri ailesi (Taslak'la aynı palet), ama beyaz zemin + koyu
 *   `line-strong` kenar + üstü çizili metin; Taslak'tan ayırt edilir, yeni renk yok.
 * - `draft` (Taslak): `surface-alt`, `line-soft`; metin `#5A6A6B` palette'te adlı
 *   karşılığı olmayan değer, ikinci kullanım yeri yok, ham hex kalır.
 */
const TONE_CLASS: Record<OrderBadgeTone, { box: string; text: string }> = {
  completed: { box: 'border-primary-border bg-primary-light', text: 'text-primary-dark' },
  approved: { box: 'border-primary bg-primary', text: 'text-white' },
  onHold: { box: 'border-plise-fg bg-plise-bg', text: 'text-plise-fg' },
  missing: { box: 'border-eksik-border bg-eksik-bg-alt', text: 'text-eksik-dark' },
  measuring: { box: 'border-primary-border bg-white', text: 'text-primary' },
  draft: { box: 'border-line-soft bg-surface-alt', text: 'text-[#5A6A6B]' },
  cancelled: { box: 'border-line-strong bg-white', text: 'text-text-muted line-through' },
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
