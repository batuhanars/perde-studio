import { View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import type { SummaryLayerGroup, SummaryNotIncludedRow, SummaryRoomGroup, SummaryRow } from '@shared/domain/orderSummary';
import { UNCOUNTED_TEXT } from '@shared/domain/layerCalc';
import { formatMoney, formatMoneyAmount, formatQuantity } from '@shared/domain/pricing';
import { catalogNoun } from '@shared/domain/productTypes';
import { toTurkishUpperCase } from '@shared/lib/text';
import type { SupplyStatus } from '@shared/domain/supplyStatus';
import { TYPE_BADGE } from '../../theme/typeBadge';
import { SupplyStatusChip } from './SupplyStatusChip';

/**
 * Sütun ağırlıkları (flex): sabit piksel yerine oran (CLAUDE.md kural 7), aynı
 * yöntem `FabricTable`da. Tasarım sırası: tip çipi · kumaş adı · miktar ·
 * × birim fiyat · satır tutarı.
 */
export const SUMMARY_COLUMNS = {
  chip: 1.5,
  name: 3,
  quantity: 1.5,
  price: 1.4,
  total: 1.6,
} as const;

/**
 * Satır. Durum çipi kumaş adı sütununun altında (dar satırda ad kısalır, çip alta iner, sayısal sütunlar bozulmaz);
 * "Siparişe dahil değil" kartında çip yok (`onSupplyChange` verilmez).
 */
function SummaryRowView({
  row,
  notIncluded = false,
  addon = false,
  onSupplyChange,
}: {
  row: SummaryRow;
  notIncluded?: boolean;
  /** Ek kalem satırı (AO3/16): rozet tekrarlanmaz (çip sütunu boş = girinti), ad "+" ile başlar; tutarı yoksa soluk ve "toplama girmedi". */
  addon?: boolean;
  onSupplyChange?: (row: SummaryRow, status: SupplyStatus) => void;
}) {
  const uncounted = addon && row.total === null;
  return (
    <View className={uncounted ? 'flex-row items-center gap-3 border-b border-line-faint px-4 py-3 opacity-50' : 'flex-row items-center gap-3 border-b border-line-faint px-4 py-3'}>
      <View style={{ flex: SUMMARY_COLUMNS.chip }}>
        {!addon && (
          <View className={`self-start rounded-md px-2.5 py-1 ${TYPE_BADGE[row.layerType].bg}`}>
            <AppText variant="body" className={`font-sans-bold text-[12px] ${TYPE_BADGE[row.layerType].fg}`}>
              {/* Etiket kesilmez: sığmazsa alt satıra kaygıp çip büyür (B5-a). */}
              {toTurkishUpperCase(row.label)}
            </AppText>
          </View>
        )}
        {notIncluded && !addon && (
          <View className="mt-1 self-start rounded-md bg-surface-alt px-2 py-0.5">
            <AppText variant="body" className="font-sans-bold text-[11px] text-text-secondary" numberOfLines={1}>
              Dahil değil
            </AppText>
          </View>
        )}
      </View>
      <View style={{ flex: SUMMARY_COLUMNS.name }}>
        <AppText
          variant="body"
          className={row.fabricName === null ? 'font-sans-medium text-[15px] text-text-label' : 'font-sans-semibold text-[15px] text-text-secondary'}
          numberOfLines={1}
        >
          {addon ? `+ ${row.fabricName ?? ''}` : (row.fabricName ?? catalogNoun(row.layerType).noneSelected)}
        </AppText>
        {/* Tür seçiliyse kayıt adı türün adının altında (Revize V2). */}
        {row.fabricSub !== null && (
          <AppText variant="subtitle" className="text-[13px] text-text-muted" numberOfLines={1}>
            {row.fabricSub}
          </AppText>
        )}
        {/* Seçenek özeti etikete eklenmez, kumaş adının altında ikincil metin (L7). */}
        {row.options !== null && (
          <AppText variant="subtitle" className="text-[13px] text-text-muted" numberOfLines={2}>
            {row.options}
          </AppText>
        )}
        {!notIncluded && onSupplyChange !== undefined && (
          <SupplyStatusChip status={row.supplyStatus} label={`${row.label} ${row.fabricName ?? ''}`.trim()} onSelect={(status) => onSupplyChange(row, status)} />
        )}
      </View>
      <AppText
        variant="measurement"
        className="text-right font-num-bold text-[18px]"
        style={{ flex: SUMMARY_COLUMNS.quantity }}
        numberOfLines={1}
      >
        {formatQuantity(row.quantity, row.unit)}
      </AppText>
      <AppText
        variant="measurement"
        className="text-right font-num-medium text-[16px] text-text-label"
        style={{ flex: SUMMARY_COLUMNS.price }}
        numberOfLines={1}
      >
        {`× ${row.unitPrice === null ? '—' : formatMoneyAmount(row.unitPrice)}`}
      </AppText>
      {uncounted ? (
        <AppText variant="body" className="text-right font-sans-semibold text-[12px] text-text-label" style={{ flex: SUMMARY_COLUMNS.total }} numberOfLines={2}>
          {UNCOUNTED_TEXT}
        </AppText>
      ) : (
        <AppText
          variant="measurement"
          className="text-right font-num-bold text-[19px]"
          style={{ flex: SUMMARY_COLUMNS.total }}
          numberOfLines={1}
        >
          {row.total === null ? '—' : formatMoney(row.total)}
        </AppText>
      )}
    </View>
  );
}

/**
 * Bir perdenin grubu (AO3/16): katman satırı, altında "+" ek kalem satırları; ek kalemi olan perdede ince çizgi ve alt toplam
 * ("Jaluzi 1 toplamı"). Ek kalemsiz perde bugünkü tek satır.
 */
function LayerGroupView({
  group,
  notIncluded = false,
  onSupplyChange,
}: {
  group: SummaryLayerGroup;
  notIncluded?: boolean;
  onSupplyChange?: (row: SummaryRow, status: SupplyStatus) => void;
}) {
  return (
    <>
      <SummaryRowView row={group.base} notIncluded={notIncluded} onSupplyChange={onSupplyChange} />
      {group.addons.map((row) => (
        <SummaryRowView key={`${row.layerId}-${row.addonId}`} row={row} addon notIncluded={notIncluded} onSupplyChange={onSupplyChange} />
      ))}
      {group.subtotal !== null && (
        <View className="flex-row items-center justify-between gap-3 border-b border-line-faint bg-surface-alt px-4 py-2">
          <AppText variant="body" className="flex-1 font-sans-semibold text-[14px] text-text-muted" numberOfLines={1}>
            {`${group.label} toplamı`}
          </AppText>
          <AppText variant="measurement" className="font-num-bold text-[17px] text-text-secondary" numberOfLines={1}>
            {formatMoney(group.subtotal)}
          </AppText>
        </View>
      )}
    </>
  );
}

/**
 * "Siparişe dahil değil" kartı (B-h): oda kartındaki satır düzeni, etiket `Oda · etiket`,
 * fiyatıyla; kartın toplamı yok. Satır yoksa çizilmez.
 */
export function NotIncludedCard({ groups }: { groups: SummaryLayerGroup<SummaryNotIncludedRow>[] }) {
  if (groups.length === 0) return null;
  return (
    <View className="overflow-hidden rounded-[14px] border border-line-softer bg-white">
      <View className="border-b border-line-softer bg-primary-light px-4 py-2.5">
        <AppText variant="label" className="font-sans-bold text-[13px] tracking-[0.06em] text-text-secondary" numberOfLines={1}>
          SİPARİŞE DAHİL DEĞİL
        </AppText>
      </View>
      {groups.map((group) => (
        <LayerGroupView key={group.layerId} group={group} notIncluded />
      ))}
    </View>
  );
}

/** Oda grubu (Ö4): başlıkta oda adı + oda ara toplamı (yalnız fiyatı tam satırlar), altında ürün satırları. */
export function RoomGroupCard({ group, onSupplyChange }: { group: SummaryRoomGroup; onSupplyChange: (row: SummaryRow, status: SupplyStatus) => void }) {
  return (
    <View className="overflow-hidden rounded-[14px] border border-line-softer bg-white">
      <View className="flex-row items-center justify-between gap-3 border-b border-line-softer bg-primary-light px-4 py-2.5">
        <AppText variant="label" className="flex-1 font-sans-bold text-[13px] tracking-[0.06em] text-text-secondary" numberOfLines={1}>
          {group.roomName}
        </AppText>
        <AppText variant="measurement" className="font-num-bold text-[17px] text-text-secondary">
          {formatMoney(group.subtotal)}
        </AppText>
      </View>
      {group.layers.map((layerGroup) => (
        <LayerGroupView key={layerGroup.layerId} group={layerGroup} onSupplyChange={onSupplyChange} />
      ))}
      {group.rustikTally !== null && (
        <View className="px-4 py-2.5">
          <AppText variant="body" className="font-sans-semibold text-[14px] text-text-label">
            {group.rustikTally}
          </AppText>
        </View>
      )}
    </View>
  );
}
