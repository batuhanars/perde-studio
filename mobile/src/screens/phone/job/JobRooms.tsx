import type { ReactNode } from 'react';
import { View } from 'react-native';

import { fabricUnitLabel } from '@shared/domain/catalog';
import { productSizeText } from '@shared/domain/jobPage';
import type { Order } from '@shared/domain/order';
import { orderSummaryNotIncludedGroups, orderSummaryRows, type SummaryRow } from '@shared/domain/orderSummary';
import { formatQuantityNumber } from '@shared/domain/pricing';
import { catalogNoun } from '@shared/domain/productTypes';
import type { SupplyStatus } from '@shared/domain/supplyStatus';
import { AppText } from '../../../components/ui/AppText';
import { useCatalogStore } from '../../../store/catalogStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { SupplyFrozenContext, SupplyStatusChip } from '../../summary/SupplyStatusChip';
import { JobSection } from './JobSection';

const detailText = (row: SummaryRow): string =>
  [row.fabricName ?? catalogNoun(row.layerType).noneSelected, row.fabricSub, row.options, row.pleatName].filter(Boolean).join(' · ');

interface ItemRowProps {
  title: string;
  detail?: string;
  children?: ReactNode;
}

function ItemRow({ title, detail, children }: ItemRowProps) {
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-2 border-b border-line py-2.5">
      <View className="flex-1" style={{ flexBasis: '55%' }}>
        <AppText className="font-sans-bold text-[16px]">{title}</AppText>
        {detail !== undefined && <AppText variant="subtitle">{detail}</AppText>}
      </View>
      {children}
    </View>
  );
}

/** Odalar ve ürünler: ad, ölçü, kumaş/model, seçenekler, ürün durumu; aksesuarlar ayrı başlıkta. */
export function JobRooms({ order, frozen }: { order: Order; frozen: boolean }) {
  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const variants = useCatalogStore((state) => state.productVariants);
  const setSupplyStatus = useMeasurementStore((state) => state.setSupplyStatus);
  const rooms = orderSummaryRows(order, fabrics, pleatTypes, variants);
  const notIncluded = orderSummaryNotIncludedGroups(order, fabrics, pleatTypes, variants);
  const sizeText = productSizeText(order);

  const chip = (label: string, status: SupplyStatus, onSelect: (next: SupplyStatus) => void) => (
    <SupplyStatusChip label={label} status={status} onSelect={onSelect} />
  );

  return (
    <SupplyFrozenContext.Provider value={frozen}>
      {rooms.length === 0 && notIncluded.length === 0 && <AppText variant="subtitle">Bu işte henüz perde yok.</AppText>}
      {rooms.map((room) => (
        <JobSection key={room.roomId} title={room.roomName}>
          <View>
            {room.layers.flatMap((group) =>
              [group.base, ...group.addons].map((row, index) => (
                <ItemRow
                  key={`${row.layerId}-${row.addonId}`}
                  title={index === 0 ? `${row.label} · ${sizeText(row)}` : `+ ${row.fabricName ?? ''}`}
                  detail={index === 0 ? detailText(row) : undefined}
                >
                  {chip(index === 0 ? row.label : (row.fabricName ?? row.label), row.supplyStatus, (status) =>
                    setSupplyStatus(
                      order.id,
                      row.addonId === null
                        ? { kind: 'layer', layerId: row.layerId }
                        : { kind: 'addon', layerId: row.layerId, addonId: row.addonId },
                      status
                    )
                  )}
                </ItemRow>
              ))
            )}
          </View>
        </JobSection>
      ))}

      {notIncluded.length > 0 && (
        <JobSection title="İşe dahil değil">
          <View>
            {notIncluded.map((group) => (
              <ItemRow
                key={group.layerId}
                title={`${group.base.roomName} · ${group.base.label} · ${sizeText(group.base)}`}
                detail={detailText(group.base)}
              />
            ))}
          </View>
        </JobSection>
      )}

      {order.items.length > 0 && (
        <JobSection title="Aksesuarlar">
          <View>
            {order.items.map((item) => (
              <ItemRow key={item.id} title={item.name} detail={`${formatQuantityNumber(item.quantity)} ${fabricUnitLabel(item.unit)}`}>
                {chip(item.name, item.supplyStatus, (status) => setSupplyStatus(order.id, { kind: 'item', itemId: item.id }, status))}
              </ItemRow>
            ))}
          </View>
        </JobSection>
      )}
    </SupplyFrozenContext.Provider>
  );
}
