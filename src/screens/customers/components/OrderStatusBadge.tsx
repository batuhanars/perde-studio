import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { orderStatusLabel } from '../../../domain/order';
import type { OrderStatus } from '../../../domain/order';

interface OrderStatusBadgeProps {
  status: OrderStatus;
}

/**
 * Sipariş listesi tablosunun durum rozeti (Sipariş Akışı Tur 1c-2, contract
 * §7b). **Tur 1'in tanıdığı yalnız iki durum var** — "Tamamlandı" ve "Eksik
 * ölçü var" tasarımda çizili ama bu contract'ın dışında (§7b: ikisi de
 * kilitleme ve eksik-ölçü türetmesine bağlı).
 *
 * Renk/kenar tokenları contract'tan birebir: `draft` → zemin `surface.alt`,
 * 1px `line.soft`; `measuring` → zemin `primary.light`, 1px `primary.border`.
 * `draft`in metin rengi (`#5A6A6B`) mevcut palette'te adlı bir karşılığı
 * olmayan bir değer — `tailwind.config.js`nin kendi kuralı gereği (yeni
 * token yalnız gerçekten karşılığı olmayan değer için) burada ham hex
 * kullanılıyor, yeni bir token açmaya değecek ikinci bir kullanım yeri yok.
 */
export function OrderStatusBadge({ status }: OrderStatusBadgeProps) {
  const isMeasuring = status === 'measuring';

  return (
    <View
      className={
        isMeasuring
          ? 'self-start rounded-full border border-primary-border bg-primary-light px-3 py-1.5'
          : 'self-start rounded-full border border-line-soft bg-surface-alt px-3 py-1.5'
      }
    >
      <AppText
        variant="body"
        className={isMeasuring ? 'font-sans-bold text-sm text-primary-dark' : 'font-sans-bold text-sm text-[#5A6A6B]'}
      >
        {orderStatusLabel(status)}
      </AppText>
    </View>
  );
}
