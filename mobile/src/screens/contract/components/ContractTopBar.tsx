import { View } from 'react-native';

import { BackButton } from '../../../components/shared/BackButton';
import { AppText } from '../../../components/ui/AppText';
import { formatOrderNumber } from '../../../domain/order';

interface ContractTopBarProps {
  orderNumber: number;
  onBack: () => void;
}

/** Sözleşme ekranı başlığı (S-e): geri + "Sözleşme · #N" (Sipariş Özeti başlığıyla aynı yükseklik ve dil). */
export function ContractTopBar({ orderNumber, onBack }: ContractTopBarProps) {
  return (
    <View className="flex-row items-center gap-3 border-b border-line-strong bg-surface px-5 py-2" style={{ minHeight: 68 }}>
      <BackButton onPress={onBack} />
      <AppText variant="body" className="flex-1 font-sans-bold text-[22px] text-text" numberOfLines={1}>
        {`Sözleşme · ${formatOrderNumber(orderNumber)}`}
      </AppText>
    </View>
  );
}
