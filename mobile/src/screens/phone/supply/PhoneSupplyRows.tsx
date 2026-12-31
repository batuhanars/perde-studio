import { Linking, Pressable, View } from 'react-native';

import { phoneCallUrl } from '@shared/domain/customer';
import { formatOrderNumber } from '@shared/domain/order';
import type { SupplyStatus } from '@shared/domain/supplyStatus';
import { supplyDetailText } from '@shared/domain/supplyTracking';
import type { SupplyTrackingGroup, SupplyTrackingRow } from '@shared/domain/supplyTracking';
import { formatDayKey } from '@shared/documents/accountingExport';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';
import { SupplyStatusChip } from '../../summary/SupplyStatusChip';
import { PhoneButton } from '../PhoneButton';

interface GroupHeaderProps {
  group: SupplyTrackingGroup;
  /** `null` = salt okunur: seçim yok. */
  allSelected: boolean | null;
  onToggle: () => void;
  /** `null` = föy düğmesi yok (markasız grup ya da salt okunur). */
  sheet: { reason: string | null; onPress: () => void; fix: { label: string; onPress: () => void } | null } | null;
}

export function PhoneSupplyGroupHeader({ group, allSelected, onToggle, sheet }: GroupHeaderProps) {
  const phone = group.brand?.phone ?? null;
  return (
    <View className="gap-2 border-b border-line bg-surface-alt px-4 py-3">
      <View className="flex-row items-center gap-2">
        <AppText variant="title" className="flex-1 text-[18px]">
          {group.name}
        </AppText>
        <AppText variant="subtitle">{`${group.rows.length} ürün`}</AppText>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {sheet !== null && <PhoneButton label="Sipariş Föyü" disabled={sheet.reason !== null} onPress={sheet.onPress} />}
        {phone !== null && (
          <PhoneButton
            label="Ara"
            tone="outline"
            onPress={() => Linking.openURL(phoneCallUrl(phone)).catch((error: unknown) => console.warn('Bağlantı açılamadı', error))}
          />
        )}
        {allSelected !== null && <PhoneButton label={allSelected ? 'Seçimi kaldır' : 'Tümünü Seç'} tone="outline" onPress={onToggle} />}
      </View>
      {sheet !== null && sheet.reason !== null && <AppText variant="subtitle">{sheet.reason}</AppText>}
      {sheet !== null && sheet.fix !== null && <PhoneButton label={sheet.fix.label} tone="outline" onPress={sheet.fix.onPress} />}
    </View>
  );
}

interface RowProps {
  row: SupplyTrackingRow;
  /** `null` = salt okunur: seçim kutusu yok. */
  selected: boolean | null;
  onToggle: (key: string) => void;
  onOpen: (orderId: string) => void;
  onStatus: (row: SupplyTrackingRow, status: SupplyStatus) => void;
}

export function PhoneSupplyRow({ row, selected, onToggle, onOpen, onStatus }: RowProps) {
  const product = [row.type, row.model, row.color].filter(Boolean).join(' · ');
  const delivery = row.deliveryDate === null ? 'Teslim tarihi yok' : `Teslim ${formatDayKey(row.deliveryDate)}`;
  return (
    <View className="flex-row gap-1 border-b border-line bg-white pr-4">
      {selected !== null && (
        <Pressable
          onPress={() => onToggle(row.key)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: selected }}
          accessibilityLabel={`${row.customerName}, ${product}, seç`}
          className="items-center justify-center pl-2"
          style={{ minWidth: TOUCH.rowMin }}
        >
          <MaterialIcons name={selected ? 'check-box' : 'check-box-outline-blank'} size={24} className={selected ? 'text-primary' : 'text-text-label'} />
        </Pressable>
      )}
      <View className={`flex-1 gap-0.5 py-3 ${selected === null ? 'pl-4' : ''}`}>
        <Pressable onPress={() => onOpen(row.orderId)} accessibilityRole="button" className="gap-0.5">
          <AppText className="font-sans-bold text-[16px]">{`${row.customerName} · ${formatOrderNumber(row.orderNumber)}`}</AppText>
          <AppText className="text-[15px]">{product}</AppText>
          <AppText variant="subtitle">{[row.place, supplyDetailText(row.size, row.quantity)].filter(Boolean).join(' · ')}</AppText>
          <AppText variant="subtitle">{[delivery, row.delivery?.label, row.waitingLabel].filter(Boolean).join(' · ')}</AppText>
        </Pressable>
        <SupplyStatusChip status={row.status} label={product} onSelect={(status) => onStatus(row, status)} />
      </View>
    </View>
  );
}
