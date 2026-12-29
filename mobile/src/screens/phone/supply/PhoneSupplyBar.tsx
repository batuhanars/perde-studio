import { View } from 'react-native';

import { supplyStatusLabel, type SupplyStatus } from '@shared/domain/supplyStatus';
import { AppText } from '../../../components/ui/AppText';
import { MARK_STATUSES } from '../../supply/SupplyBottomPanel';
import type { SupplyOutcome } from '../../supply/useSupplyMarking';
import { PhoneButton } from '../PhoneButton';

interface PhoneSupplyBarProps {
  outcome: SupplyOutcome | null;
  selectedCount: number;
  busy: boolean;
  onMark: (status: SupplyStatus) => void;
  onClear: () => void;
  onUndo: () => void;
  onDismiss: () => void;
}

/** Altta: seçim varken işaretleme düğmeleri, yazımdan sonra sonuç ve Geri Al. */
export function PhoneSupplyBar({ outcome, selectedCount, busy, onMark, onClear, onUndo, onDismiss }: PhoneSupplyBarProps) {
  if (selectedCount === 0 && outcome === null) return null;
  // Yeni seçim yapılırken eski sonuç yer kaplamasın; yazılamayan satırın nedeni ise kalır.
  const showOutcome = outcome !== null && (selectedCount === 0 || outcome.warnings.length > 0);
  return (
    <View className="gap-2 border-t border-line bg-white p-3">
      {showOutcome && (
        <View className="gap-1">
          {outcome.done !== null && <AppText className="font-sans-bold text-[15px]">{outcome.done}</AppText>}
          {outcome.warnings.map((warning) => (
            <AppText key={warning} className="font-sans-semibold text-[14px] text-eksik-dark">
              {warning}
            </AppText>
          ))}
          <View className="flex-row gap-2">
            {outcome.written.length > 0 && <PhoneButton label="Geri Al" tone="outline" grow disabled={busy} onPress={onUndo} />}
            <PhoneButton label="Kapat" tone="outline" grow onPress={onDismiss} />
          </View>
        </View>
      )}
      {selectedCount > 0 && (
        <View className="gap-2">
          <View className="flex-row items-center justify-between gap-2">
            <AppText className="font-sans-bold text-[15px]">{`${selectedCount} ürün seçildi`}</AppText>
            <PhoneButton label="Vazgeç" tone="outline" onPress={onClear} />
          </View>
          <View className="flex-row gap-2">
            {MARK_STATUSES.map((status) => (
              <PhoneButton key={status} label={supplyStatusLabel(status)} grow compact disabled={busy} onPress={() => onMark(status)} />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
