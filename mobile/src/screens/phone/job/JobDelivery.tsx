import { View } from 'react-native';

import { istanbulDayKey } from '@shared/domain/accountAccess';
import { deliveryDaysLeft } from '@shared/domain/jobPage';
import type { Order } from '@shared/domain/order';
import { ActionIcon } from '../../../components/ui/actionIcons';
import { AppText } from '../../../components/ui/AppText';
import { useMeasurementStore } from '../../../store/measurementStore';
import { DeliveryDateBox } from '../../summary/DeliveryDateBox';
import { JobSection } from './JobSection';

function daysText(days: number): string {
  if (days < 0) return `${-days} gün geçti`;
  return days === 0 ? 'Bugün' : `${days} gün kaldı`;
}

/** Teslim tarihi: göster, değiştir, temizle, kalan gün. */
export function JobDelivery({ order, writable }: { order: Order; writable: boolean }) {
  const days = deliveryDaysLeft(order, istanbulDayKey(Date.now()));
  return (
    <JobSection title="Teslim Tarihi">
      <View className="flex-row flex-wrap items-center gap-3">
        <ActionIcon action="delivery" size={22} className="text-primary" />
        <DeliveryDateBox
          label="Teslim Tarihi"
          hideLabel
          value={order.deliveryDate}
          onChange={(stored) => useMeasurementStore.getState().setDeliveryDate(order.id, stored)}
          disabled={!writable}
          accessibilityLabel="Teslim tarihi"
          clearAccessibilityLabel="Teslim tarihini temizle"
        />
        {days !== null && <AppText variant="subtitle">{daysText(days)}</AppText>}
      </View>
    </JobSection>
  );
}
