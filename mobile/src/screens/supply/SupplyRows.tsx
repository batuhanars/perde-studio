import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { formatOrderNumber } from '@shared/domain/order';
import { formatDeliveryDate } from '@shared/domain/orderSummary';
import { supplyStatusLabel } from '@shared/domain/supplyStatus';
import { supplyDetailText, type SupplyTrackingRow } from '@shared/domain/supplyTracking';
import { AppText } from '../../components/ui/AppText';
import { ActionIcon } from '../../components/ui/actionIcons';
import { MaterialIcons } from '../../components/ui/Icon';
import { TOUCH } from '../../theme/layout';

/** Satırdaki ilk metin satırlarının ortak yüksekliği: onay kutusu, iş adı, ürün ve teslim aynı hizada başlar. */
const FIRST_LINE = 22;
/** İş adı bağlantısı `TOUCH.rowMin` yüksekliğinde kalır; fazlası negatif marjla kart dolgusuna taşar, metin aşağı inmez. */
const LINK_BLEED = (TOUCH.rowMin - FIRST_LINE) / 2;

export type CheckState = 'checked' | 'unchecked' | 'partial';

const CHECK_ICON = { checked: 'check-box', unchecked: 'check-box-outline-blank', partial: 'indeterminate-check-box' } as const;

function CheckIcon({ state }: { state: CheckState }) {
  return <MaterialIcons name={CHECK_ICON[state]} size={26} className={state === 'unchecked' ? 'text-text-label' : 'text-primary'} />;
}

interface SupplyGroupRowProps {
  name: string;
  count: number;
  state: CheckState | null;
  onToggle: () => void;
  /** Yalnız marka grubunda ve yazabilen hesapta: "Sipariş Geç". */
  order?: { disabled: boolean; reason: string | null; onPress: () => void } | null;
}

/** Marka (ya da sabit grup) başlığı: ad, bekleyen sayısı, "Tümünü seç", markada "Sipariş Geç". */
export function SupplyGroupRow({ name, count, state, onToggle, order = null }: SupplyGroupRowProps) {
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-3 px-6 pt-5">
      <View className="shrink">
        <AppText variant="body" className="font-sans-bold text-[17px] text-text">
          {name}
        </AppText>
        <AppText variant="body" className="text-[13px] text-text-label">
          {`${count} ürün`}
        </AppText>
      </View>
      <View className="flex-row flex-wrap items-center gap-3">
        {state !== null && (
          <Pressable
            onPress={onToggle}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: state === 'partial' ? 'mixed' : state === 'checked' }}
            accessibilityLabel={`${name}: tümünü seç`}
            className="flex-row items-center gap-2 px-2"
            style={{ minHeight: TOUCH.buttonMin }}
          >
            <CheckIcon state={state} />
            <AppText variant="body" className="font-sans-semibold text-[15px] text-text">
              Tümünü seç
            </AppText>
          </Pressable>
        )}
        {order !== null && (
          <Pressable
            onPress={order.onPress}
            // Nedeni olan pasif düğme dokunulabilir kalır (soluk görünür), dokununca nedeni söyler.
            disabled={order.disabled && order.reason === null}
            accessibilityRole="button"
            accessibilityState={{ disabled: order.disabled && order.reason === null }}
            accessibilityHint={order.reason ?? undefined}
            accessibilityLabel={`${name}: Sipariş Geç`}
            className={`flex-row items-center gap-2 rounded-xl border border-line-strong bg-white px-4 ${order.disabled ? 'opacity-50' : ''}`}
            style={{ minHeight: TOUCH.buttonMin }}
          >
            <ActionIcon action="supplierOrder" size={20} className="text-primary" />
            <AppText variant="body" className="font-sans-bold text-[15px] text-text">
              Sipariş Geç
            </AppText>
          </Pressable>
        )}
      </View>
    </View>
  );
}

interface SupplyItemRowProps {
  row: SupplyTrackingRow;
  /** `null`: salt okunur hesap, kutu yok. */
  selected: boolean | null;
  onToggle: (key: string) => void;
  onOpen: (orderId: string) => void;
}

/** Ürün satırı: satıra dokunmak seçer, müşteri adı işin Özet'ini açar. Sütunlar dar ekranda alta sarar. Fiyat yok. */
export const SupplyItemRow = memo(function SupplyItemRow({ row, selected, onToggle, onOpen }: SupplyItemRowProps) {
  const title = `${formatOrderNumber(row.orderNumber)} ${row.customerName}`;
  const product = [row.type, row.model, row.color].filter((part) => part !== null).join(' · ');
  const detail = supplyDetailText(row.size, row.quantity);
  return (
    <Pressable
      onPress={() => onToggle(row.key)}
      disabled={selected === null}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected === true }}
      accessibilityLabel={`Seç: ${title} ${product}`}
      className={`mx-6 mt-2 flex-row items-start gap-3 rounded-[14px] border p-3 ${selected ? 'border-primary bg-primary-light' : 'border-line bg-white'}`}
    >
      {selected !== null && (
        <View className="justify-center" style={{ height: FIRST_LINE }}>
          <CheckIcon state={selected ? 'checked' : 'unchecked'} />
        </View>
      )}
      <View className="flex-1 flex-row flex-wrap gap-x-4 gap-y-1">
        <View className="z-10 grow basis-[180px]">
          <Pressable
            onPress={() => onOpen(row.orderId)}
            accessibilityRole="link"
            accessibilityLabel={`Özeti aç: ${title}`}
            className="justify-center self-start"
            style={{ minHeight: TOUCH.rowMin, marginVertical: -LINK_BLEED }}
          >
            <AppText variant="body" className="font-sans-bold text-[16px] leading-[22px] text-primary underline">
              {title}
            </AppText>
          </Pressable>
          {row.place !== null && (
            <AppText variant="body" className="text-[14px] text-text-secondary">
              {row.place}
            </AppText>
          )}
        </View>
        <View className="grow basis-[220px]">
          <AppText variant="body" className="font-sans-semibold text-[15px] leading-[22px] text-text">
            {product}
          </AppText>
          {detail !== null && (
            <AppText variant="body" className="text-[14px] text-text-secondary">
              {detail}
            </AppText>
          )}
        </View>
        <View className="grow basis-[150px]">
          <AppText variant="body" className="text-[14px] leading-[22px] text-text-secondary">
            {row.deliveryDate === null ? 'Teslim tarihi yok' : `Teslim ${formatDeliveryDate(row.deliveryDate)}`}
          </AppText>
          {row.delivery !== null && (
            <AppText variant="body" className="font-sans-bold text-[14px] text-eksik-dark">
              {row.delivery.label}
            </AppText>
          )}
          <AppText variant="body" className="font-sans-semibold text-[14px] text-text">
            {[supplyStatusLabel(row.status), row.waitingLabel].filter((part) => part !== null).join(' · ')}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
});
