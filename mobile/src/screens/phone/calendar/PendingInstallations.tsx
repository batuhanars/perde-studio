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

export interface PendingInstallationRow {
  orderId: string;
  number: number;
  customerName: string | null;
  day: string | null;
}

/** "Montaj yapıldı mı?" bekleyen işler, müşteri adıyla; eski gün üstte. */
export function usePendingInstallations(today: string): PendingInstallationRow[] {
  const orders = useMeasurementStore((state) => state.orders);
  const customers = useCustomerStore((state) => state.customers);
  return useMemo(
    () =>
      pendingInstallations(orders, customers, today).map((order) => ({
        orderId: order.id,
        number: order.number,
        customerName: customers.find((customer) => customer.id === order.customerId)?.name ?? null,
        day: order.installationOn,
      })),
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
    <CollapsibleSection id={`${scope}.pendingInstallations`} title="Montaj yapıldı mı?" count={rows.length} urgent>
      <View>
        {rows.map((row) => (
          <Pressable
            key={row.orderId}
            onPress={() => onOpen(row.orderId)}
            accessibilityRole="button"
            className="flex-row items-center gap-3 border-b border-line py-2"
            style={{ minHeight: TOUCH.fieldHeight }}
          >
            <View className="flex-1">
              <AppText className="font-sans-bold text-[16px]">{row.customerName ?? '—'}</AppText>
              <AppText variant="subtitle" className="text-eksik-dark">
                {`İş ${formatOrderNumber(row.number)} · Montaj: ${formatDeliveryDate(row.day)}`}
              </AppText>
            </View>
            <MaterialIcons name="chevron-right" size={22} className="text-text-muted" />
          </Pressable>
        ))}
      </View>
    </CollapsibleSection>
  );
}
