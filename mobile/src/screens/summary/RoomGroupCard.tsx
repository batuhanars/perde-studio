import { View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import type { SummaryNotIncludedRow, SummaryRoomGroup, SummaryRow } from '../../domain/orderSummary';
import { formatMoney, formatMoneyAmount, formatQuantity } from '../../domain/pricing';
import { toTurkishUpperCase } from '../../lib/text';
import type { ProductType } from '../../domain/types';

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
 * Tip çipi renkleri: `ProductRow`daki rozet seti (tasarımın kendi rozetleri).
 * Sınıf adları tam metin (NativeWind derleme anında kaynaktan okur).
 */
const BADGE_CLASSES: Record<ProductType, string> = {
  tul: 'bg-tul-bg',
  fon: 'bg-fon-bg',
  guneslik: 'bg-surface-alt',
  rustik: 'bg-surface-alt',
  stor: 'bg-stor-bg',
  jaluzi: 'bg-surface-alt',
  plise: 'bg-plise-bg',
};
const BADGE_TEXT_CLASSES: Record<ProductType, string> = {
  tul: 'text-tul-fg',
  fon: 'text-fon-fg',
  guneslik: 'text-text-secondary',
  rustik: 'text-text-secondary',
  stor: 'text-stor-fg',
  jaluzi: 'text-text-secondary',
  plise: 'text-plise-fg',
};

function SummaryRowView({ row, notIncluded = false }: { row: SummaryRow; notIncluded?: boolean }) {
  return (
    <View className="flex-row items-center gap-3 border-b border-line-faint px-4 py-3">
      <View style={{ flex: SUMMARY_COLUMNS.chip }}>
        <View className={`self-start rounded-md px-2.5 py-1 ${BADGE_CLASSES[row.layerType]}`}>
          <AppText variant="body" className={`font-sans-bold text-[12px] ${BADGE_TEXT_CLASSES[row.layerType]}`}>
            {/* Etiket kesilmez: sığmazsa alt satıra kaygıp çip büyür (B5-a). */}
            {toTurkishUpperCase(row.label)}
          </AppText>
        </View>
        {notIncluded && (
          <View className="mt-1 self-start rounded-md bg-surface-alt px-2 py-0.5">
            <AppText variant="body" className="font-sans-bold text-[11px] text-text-secondary" numberOfLines={1}>
              Dahil değil
            </AppText>
          </View>
        )}
      </View>
      <AppText
        variant="body"
        className={row.fabricName === null ? 'font-sans-medium text-[15px] text-text-label' : 'font-sans-semibold text-[15px] text-text-secondary'}
        style={{ flex: SUMMARY_COLUMNS.name }}
        numberOfLines={1}
      >
        {row.fabricName ?? 'Kumaş seçilmedi'}
      </AppText>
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
      <AppText
        variant="measurement"
        className="text-right font-num-bold text-[19px]"
        style={{ flex: SUMMARY_COLUMNS.total }}
        numberOfLines={1}
      >
        {row.total === null ? '—' : formatMoney(row.total)}
      </AppText>
    </View>
  );
}

/**
 * "Siparişe dahil değil" kartı (B-h): oda kartındaki satır düzeni, etiket `Oda · etiket`,
 * fiyatıyla; kartın toplamı yok. Satır yoksa çizilmez.
 */
export function NotIncludedCard({ rows }: { rows: SummaryNotIncludedRow[] }) {
  if (rows.length === 0) return null;
  return (
    <View className="overflow-hidden rounded-[14px] border border-line-softer bg-white">
      <View className="border-b border-line-softer bg-primary-light px-4 py-2.5">
        <AppText variant="label" className="font-sans-bold text-[13px] tracking-[0.06em] text-text-secondary" numberOfLines={1}>
          SİPARİŞE DAHİL DEĞİL
        </AppText>
      </View>
      {rows.map((row) => (
        <SummaryRowView key={row.layerId} row={row} notIncluded />
      ))}
    </View>
  );
}

/** Oda grubu (Ö4): başlıkta oda adı + oda ara toplamı (yalnız fiyatı tam satırlar), altında ürün satırları. */
export function RoomGroupCard({ group }: { group: SummaryRoomGroup }) {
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
      {group.rows.map((row) => (
        <SummaryRowView key={row.layerId} row={row} />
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
