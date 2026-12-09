import { useRef } from 'react';
import { Pressable, View } from 'react-native';

import type { Rect } from '../../components/shared/keypadPosition';
import { RowChevron } from '../../components/shared/RowChevron';
import { ROW_PRESSED_CLASS } from '../../components/shared/rowChevronStyle';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { fabricUnitLabel } from '@shared/domain/catalog';
import type { OrderItem } from '@shared/domain/order';
import { GIFT_LABEL, isGift, itemTotal } from '@shared/domain/orderSummary';
import { formatMoney, formatMoneyAmount, formatQuantityNumber } from '@shared/domain/pricing';
import type { SupplyStatus } from '@shared/domain/supplyStatus';
import { TOUCH } from '../../theme/layout';
import { SupplyStatusChip } from './SupplyStatusChip';
import { SUMMARY_COLUMNS } from './RoomGroupCard';

interface AccessoryGroupProps {
  items: readonly OrderItem[];
  /** Aksesuar toplamı (başlıkta; fiyatı eksik kalemler katılmaz). */
  subtotal: number;
  onAdd: () => void;
  onEdit: (item: OrderItem) => void;
  onOpenMenu: (item: OrderItem, anchor: Rect) => void;
  /** Durum çipi (Teslim Revize AK): kilitliyken de çalışır. */
  onSupplyChange: (item: OrderItem, status: SupplyStatus) => void;
  /** Kilitli sipariş (L-e): kalem satırında ⋮ ve düzenleme yok, "+ Kalem Ekle" gizli. */
  locked: boolean;
  /** Başlık etiketi (`accessoriesLabel`, Teslim Revize Q4). */
  label: string;
}

function ItemRow({
  item,
  locked,
  onEdit,
  onOpenMenu,
  onSupplyChange,
}: {
  item: OrderItem;
  locked: boolean;
  onEdit: () => void;
  onOpenMenu: (anchor: Rect) => void;
  onSupplyChange: (status: SupplyStatus) => void;
}) {
  const moreRef = useRef<View>(null);
  const total = itemTotal(item);
  return (
    <Pressable
      onPress={onEdit}
      disabled={locked}
      accessibilityLabel={item.name}
      className={`flex-row items-center gap-3 border-b border-line-faint ${locked ? 'pr-4' : ROW_PRESSED_CLASS} pl-4`}
      style={{ minHeight: TOUCH.rowMax + 8 }}
    >
      <View className="py-2" style={{ flex: SUMMARY_COLUMNS.chip + SUMMARY_COLUMNS.name }}>
        <AppText variant="body" className="font-sans-semibold text-[15px] text-text-secondary" numberOfLines={1}>
          {item.name}
        </AppText>
        {/* Çip satırın Pressable'ı içinde ama kendi dokunuşunu yutar: düzenleme formu açılmaz, kilitliyken de çalışır. */}
        <SupplyStatusChip status={item.supplyStatus} label={item.name} onSelect={onSupplyChange} />
      </View>
      <AppText variant="measurement" className="text-right font-num-bold text-[18px]" style={{ flex: SUMMARY_COLUMNS.quantity }} numberOfLines={1}>
        {`${formatQuantityNumber(item.quantity)} ${fabricUnitLabel(item.unit)}`}
      </AppText>
      <AppText
        variant="measurement"
        className="text-right font-num-medium text-[16px] text-text-label"
        style={{ flex: SUMMARY_COLUMNS.price }}
        numberOfLines={1}
      >
        {`× ${item.unitPrice === null ? '—' : isGift(item) ? GIFT_LABEL : formatMoneyAmount(item.unitPrice)}`}
      </AppText>
      <AppText
        variant="measurement"
        className={`text-right font-num-bold text-[19px] ${isGift(item) ? 'text-primary-dark' : ''}`}
        style={{ flex: SUMMARY_COLUMNS.total }}
        numberOfLines={1}
      >
        {total === null ? '—' : isGift(item) ? GIFT_LABEL : formatMoney(total)}
      </AppText>
      {!locked && <RowChevron />}
      {!locked && (
        <Pressable
          ref={moreRef}
          onPress={() => moreRef.current?.measureInWindow((x, y, width, height) => onOpenMenu({ x, y, width, height }))}
          accessibilityLabel={`${item.name} seçenekleri`}
          className="items-center justify-center rounded-full"
          style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
        >
          <MaterialIcons name="more-vert" size={20} className="text-text-muted" />
        </Pressable>
      )}
    </Pressable>
  );
}

/**
 * "AKSESUAR (İSKONTO DIŞI)" grubu (Ö7): oda dışı kalemler (korniş vb.) ve
 * "+ Kalem Ekle". Kalem satırında ⋮ → Düzenle / Sil (katalog menü deseni).
 * Kalem yokken yalnız ekle düğmesi görünür.
 */
export function AccessoryGroup({ items, subtotal, onAdd, onEdit, onOpenMenu, onSupplyChange, locked, label }: AccessoryGroupProps) {
  return (
    <View className="overflow-hidden rounded-[14px] border border-line-softer bg-white">
      <View className="flex-row items-center justify-between gap-3 border-b border-line-softer bg-surface-alt px-4 py-2.5">
        <AppText variant="label" className="flex-1 font-sans-bold text-[13px] tracking-[0.06em] text-text-secondary" numberOfLines={1}>
          {label}
        </AppText>
        <AppText variant="measurement" className="font-num-bold text-[17px] text-text-secondary">
          {formatMoney(subtotal)}
        </AppText>
      </View>
      {items.map((item) => (
        <ItemRow
          key={item.id}
          item={item}
          locked={locked}
          onEdit={() => onEdit(item)}
          onOpenMenu={(anchor) => onOpenMenu(item, anchor)}
          onSupplyChange={(status) => onSupplyChange(item, status)}
        />
      ))}
      {!locked && (
        <View className="p-3">
          <Pressable
            onPress={onAdd}
            accessibilityLabel="Kalem Ekle"
            className="items-center justify-center rounded-xl border-[1.5px] border-dashed border-add-border bg-add-bg"
            style={{ height: TOUCH.buttonMin }}
          >
            <AppText variant="body" className="font-sans-bold text-base text-primary">
              + Kalem Ekle
            </AppText>
          </Pressable>
        </View>
      )}
    </View>
  );
}
