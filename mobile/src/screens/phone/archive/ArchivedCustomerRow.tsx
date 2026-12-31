import { View } from 'react-native';

import type { Customer } from '@shared/domain/customer';
import { AppText } from '../../../components/ui/AppText';
import { PhoneButton } from '../PhoneButton';

interface ArchivedCustomerRowProps {
  customer: Customer;
  jobCount: number;
  /** Verilmezse (salt okunur) düğme çizilmez. */
  onRestore?: () => void;
}

/** Arşivdeki müşteri: ad, telefon, iş sayısı ve geri alma düğmesi. */
export function ArchivedCustomerRow({ customer, jobCount, onRestore }: ArchivedCustomerRowProps) {
  const details = [customer.phone, `${jobCount} iş`].filter(Boolean).join(' · ');
  return (
    <View className="gap-3 rounded-xl border border-line bg-white p-3.5">
      <View>
        <AppText numberOfLines={1} className="font-sans-bold text-[17px]">
          {customer.name}
        </AppText>
        <AppText className="font-sans-medium text-[14px] text-text-muted">{details}</AppText>
      </View>
      {onRestore !== undefined && <PhoneButton label="Arşivden Çıkar" tone="outline" onPress={onRestore} />}
    </View>
  );
}
