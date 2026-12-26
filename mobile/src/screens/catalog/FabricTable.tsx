import { useRef } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import type { Rect } from '../../components/shared/keypadPosition';
import { RowChevron, RowChevronSpacer } from '../../components/shared/RowChevron';
import { ROW_PRESSED_CLASS } from '../../components/shared/rowChevronStyle';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { fabricUnitLabel, type Fabric } from '@shared/domain/catalog';
import { formatOrderDate } from '@shared/domain/order';
import { formatMoney } from '@shared/domain/pricing';
import type { FabricUnit } from '@shared/domain/types';
import { TOUCH } from '../../theme/layout';
import { useAccountReadOnly } from '../../store/authStore';

/**
 * Sütun ağırlıkları (flex). Tasarımın grid'i `150 1fr 170 110 160 150`
 * (Marka · Model · Renk · Birim · Birim Fiyat · Güncelleme Tarihi); sabit piksel
 * yerine oran olarak alındı (CLAUDE.md kural 7). Seçim kutusu sütunu yok
 * (contract §5b: kapsam dışı).
 */
const COLUMNS = {
  brand: 1.15,
  model: 1.6,
  color: 1.3,
  unit: 0.8,
  price: 1.15,
  updated: 1.25,
} as const;

/** Birim rozeti renkleri: tasarımın `unitBadge` haritası (bg, fg). */
const UNIT_BADGE: Record<FabricUnit, { bg: string; fg: string }> = {
  mt: { bg: '#EAF4F3', fg: '#0B5D56' },
  m2: { bg: '#EEF0F9', fg: '#3E4A8A' },
  adet: { bg: '#F1F4F4', fg: '#5A6A6B' },
};

/** Yalnız görünen satırlar çizilir: katalog yüzlerce ürüne çıkınca açılış ve arama ağırlaşmaz. */
const LIST_INITIAL_ROWS = 14;
const LIST_BATCH_ROWS = 12;
const LIST_WINDOW_SIZE = 5;

interface FabricTableProps {
  fabrics: Fabric[];
  onPressFabric: (fabric: Fabric) => void;
  /** ⋮ düğmesine dokununca; menüyü çağıran açar. */
  onOpenMenu: (fabric: Fabric, anchor: Rect) => void;
}

interface FabricRowProps {
  fabric: Fabric;
  onPress: () => void;
  onOpenMenu: (anchor: Rect) => void;
}

/** Tek kumaş satırı; sonda ⋮ sütunu (başlıkta aynı genişlikte boş yer tutucu). */
function FabricRow({ fabric, onPress, onOpenMenu }: FabricRowProps) {
  const moreRef = useRef<View>(null);
  const readOnly = useAccountReadOnly(); // salt okunur hesap: satır düzenleme açmaz, ⋮ yok (W5b)
  const badge = UNIT_BADGE[fabric.unit];
  return (
    <Pressable
      onPress={onPress}
      disabled={readOnly}
      accessibilityLabel={`${fabric.brand} ${fabric.model}`}
      className={`flex-row items-center gap-3 border-b border-line-softer px-[18px] ${ROW_PRESSED_CLASS}`}
      style={{ minHeight: 64 }}
    >
      <AppText variant="body" className="font-sans-bold text-[16.5px]" style={{ flex: COLUMNS.brand }} numberOfLines={1}>
        {fabric.brand}
      </AppText>
      <AppText variant="body" className="font-sans-medium text-base text-text-secondary" style={{ flex: COLUMNS.model }} numberOfLines={1}>
        {fabric.model}
      </AppText>
      <AppText variant="body" className="font-sans-medium text-base text-text-muted" style={{ flex: COLUMNS.color }} numberOfLines={1}>
        {fabric.color ?? ''}
      </AppText>
      <View style={{ flex: COLUMNS.unit }}>
        <View className="self-start rounded-md px-2.5 py-1" style={{ backgroundColor: badge.bg }}>
          <AppText variant="body" className="font-sans-bold text-[13px]" style={{ color: badge.fg }}>
            {fabricUnitLabel(fabric.unit)}
          </AppText>
        </View>
      </View>
      <AppText variant="measurement" className="text-right font-num-bold text-[22px]" style={{ flex: COLUMNS.price }} numberOfLines={1}>
        {fabric.unitPrice === null ? '—' : formatMoney(fabric.unitPrice)}
      </AppText>
      <AppText variant="measurement" className="text-right font-num-medium text-[18px] text-text-label" style={{ flex: COLUMNS.updated }} numberOfLines={1}>
        {fabric.priceUpdatedAt === null ? '—' : formatOrderDate(fabric.priceUpdatedAt)}
      </AppText>
      {readOnly ? <RowChevronSpacer /> : <RowChevron />}
      {readOnly ? (
        <View style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }} />
      ) : (
      <Pressable
        ref={moreRef}
        onPress={() => moreRef.current?.measureInWindow((x, y, width, height) => onOpenMenu({ x, y, width, height }))}
        accessibilityLabel={`${fabric.brand} ${fabric.model} seçenekleri`}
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
 * Kumaş tablosu (Fiyat contract §5b). Sütunlar `flex` oranıyla küçülür, uzun
 * metin `numberOfLines={1}` ile kısalır; yatay sayfa kaydırması yok. Satıra
 * dokununca düzenleme formu açılır (çağıran).
 */
export function FabricTable({ fabrics, onPressFabric, onOpenMenu }: FabricTableProps) {
  return (
    <View className="mx-6 mb-5 shrink overflow-hidden rounded-[14px] border border-line-softer bg-white">
      <View className="flex-row items-center gap-3 border-b border-line-softer bg-surface-raised px-[18px] py-3">
        <AppText variant="label" className="font-sans-bold" style={{ flex: COLUMNS.brand }} numberOfLines={1}>
          Marka
        </AppText>
        <AppText variant="label" className="font-sans-bold" style={{ flex: COLUMNS.model }} numberOfLines={1}>
          Model
        </AppText>
        <AppText variant="label" className="font-sans-bold" style={{ flex: COLUMNS.color }} numberOfLines={1}>
          Renk
        </AppText>
        <AppText variant="label" className="font-sans-bold" style={{ flex: COLUMNS.unit }} numberOfLines={1}>
          Birim
        </AppText>
        <AppText variant="label" className="text-right font-sans-bold" style={{ flex: COLUMNS.price }} numberOfLines={1}>
          Birim Fiyat
        </AppText>
        <AppText variant="label" className="text-right font-sans-bold" style={{ flex: COLUMNS.updated }} numberOfLines={1}>
          Güncelleme Tarihi
        </AppText>
        <RowChevronSpacer />
        <View style={{ width: TOUCH.rowMin }} />
      </View>

      <FlatList
        data={fabrics}
        keyExtractor={(fabric) => fabric.id}
        style={{ flexGrow: 0 }}
        renderItem={({ item }) => (
          <FabricRow fabric={item} onPress={() => onPressFabric(item)} onOpenMenu={(anchor) => onOpenMenu(item, anchor)} />
        )}
        initialNumToRender={LIST_INITIAL_ROWS}
        maxToRenderPerBatch={LIST_BATCH_ROWS}
        windowSize={LIST_WINDOW_SIZE}
      />
    </View>
  );
}
