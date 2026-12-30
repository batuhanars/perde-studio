import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { pendingInstallations } from '@shared/domain/installation';
import { formatOrderNumber } from '@shared/domain/order';
import { formatDeliveryDate } from '@shared/domain/orderSummary';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { CollapsibleSection } from '../CollapsibleSection';
import { CallButton } from './CallButton';

export interface PendingInstallationRow {
  orderId: string;
  number: number;
  customerName: string | null;
  /** Yalnız gün; saat satırın solunda ayrı yazar. */
  dayText: string;
  time: string | null;
  phone: string | null;
}

/** "Montaj bekleyen" işler, müşteri adıyla; eski gün üstte. */
export function usePendingInstallations(today: string): PendingInstallationRow[] {
  const orders = useMeasurementStore((state) => state.orders);
  const customers = useCustomerStore((state) => state.customers);
  return useMemo(
    () =>
      pendingInstallations(orders, customers, today).map((order) => {
        const customer = customers.find((candidate) => candidate.id === order.customerId);
        return {
          orderId: order.id,
          number: order.number,
          customerName: customer?.name ?? null,
          dayText: formatDeliveryDate(order.installationOn),
          time: order.installationTime,
          phone: customer?.phone ?? null,
        };
      }),
    [orders, customers, today]
  );
}

interface PendingInstallationsProps {
  scope: 'today' | 'calendar';
  rows: readonly PendingInstallationRow[];
  onOpen: (orderId: string) => void;
}

/** Bekleyen yoksa çizilmez; dokununca iş özeti (cevap orada). */
export function PendingInstallations({ scope, rows, onOpen }: PendingInstallationsProps) {
  if (rows.length === 0) return null;
  return (
    <CollapsibleSection id={`${scope}.pendingInstallations`} title="Montaj bekleyen" count={rows.length} urgent>
      <View>
        {rows.map((row) => (
          <View key={row.orderId} className="flex-row items-center gap-2 border-b border-line">
            <Pressable
              onPress={() => onOpen(row.orderId)}
              accessibilityRole="button"
              className="flex-1 flex-row items-center gap-3 py-2"
              style={{ minHeight: TOUCH.fieldHeight }}
            >
              {row.time !== null && <AppText className="min-w-[52px] font-num-bold text-[20px]">{row.time}</AppText>}
              <View className="flex-1">
                <AppText className="font-sans-bold text-[16px]">{row.customerName ?? '—'}</AppText>
                <AppText variant="subtitle" className="text-eksik-dark">
                  {`İş ${formatOrderNumber(row.number)} · Montaj: ${row.dayText}`}
                </AppText>
              </View>
              <MaterialIcons name="chevron-right" size={22} className="text-text-muted" />
            </Pressable>
            {row.phone !== null && <CallButton name={row.customerName ?? '—'} phone={row.phone} />}
          </View>
        ))}
      </View>
    </CollapsibleSection>
  );
}
