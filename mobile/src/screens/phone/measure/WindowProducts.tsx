import { Pressable, View } from 'react-native';

import { layerFabricLines } from '@shared/domain/catalog';
import { formatMoney, layerTotal } from '@shared/domain/pricing';
import { quickProductRows, type QuickProductRow } from '@shared/domain/quickProductRows';
import type { Window } from '@shared/domain/types';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useCatalogStore } from '../../../store/catalogStore';
import { TOUCH } from '../../../theme/layout';
import { PhoneButton } from '../PhoneButton';

interface WindowProductsProps {
  win: Window;
  /** Liste açık; kapalıyken yalnız başlık. */
  open: boolean;
  readOnly: boolean;
  onFold: () => void;
  onProduct: (layerId: string) => void;
  /** "+ Ürün": tuş takımının yerine ürün çipleri. */
  onAdd: () => void;
}

function rowValue(row: QuickProductRow): string {
  if (!row.included) return 'Dahil değil';
  if (row.missing) return 'Ölçü gir';
  return row.total > 0 ? formatMoney(row.total) : '';
}

/** Pencere kartının perde listesi: ad, ölçü, kumaş, tutar ya da eksik işareti; dokununca ürün sayfası. */
export function WindowProducts({ win, open, readOnly, onFold, onProduct, onAdd }: WindowProductsProps) {
  const fabrics = useCatalogStore((state) => state.fabrics);
  const variants = useCatalogStore((state) => state.productVariants);
  const rows = quickProductRows(win);

  /** "120 × 260 · Marka Model": ölçü ve seçili kumaş ya da model (çiftte ikisi de). */
  function detail(row: QuickProductRow): string {
    const names = row.layers.map((layer) => layerFabricLines(layer.pricing, fabrics, variants).name);
    return [row.size, [...new Set(names.filter((name) => name !== null))].join(', ')].filter(Boolean).join(' · ');
  }
  const missing = rows.filter((row) => row.missing).length;
  const total = win.productLayers.filter((layer) => layer.included).reduce((sum, layer) => sum + layerTotal(layer), 0);

  return (
    <View className="gap-2">
      {rows.length > 0 && (
        <Pressable
          onPress={onFold}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          className="flex-row items-center gap-2"
          style={{ minHeight: TOUCH.rowMin }}
        >
          <AppText className="font-sans-bold text-[16px]">{`Perdeler (${rows.length})`}</AppText>
          <AppText className={`flex-1 text-right font-sans-semibold text-[14px] ${missing > 0 ? 'text-eksik-text' : 'text-text-muted'}`}>
            {missing > 0 ? `${missing} perdede ölçü eksik` : total > 0 ? formatMoney(total) : ''}
          </AppText>
          <MaterialIcons name={open ? 'expand-more' : 'chevron-right'} size={22} className="text-text-muted" />
        </Pressable>
      )}
      {open &&
        rows.map((row) => (
          <Pressable
            key={row.id}
            onPress={() => onProduct(row.id)}
            accessibilityRole="button"
            accessibilityLabel={row.label}
            className="flex-row items-center gap-2 rounded-xl border border-line bg-white px-3 py-1.5"
            style={{ minHeight: TOUCH.buttonMin }}
          >
            <View className="min-w-0 flex-1">
              <AppText className="font-sans-semibold text-[15px]">{row.label}</AppText>
              {detail(row) !== '' && <AppText variant="subtitle">{detail(row)}</AppText>}
            </View>
            <AppText className={`font-num-semibold text-[15px] ${row.missing ? 'text-eksik-text' : 'text-text-muted'}`}>
              {rowValue(row)}
            </AppText>
            <MaterialIcons name="chevron-right" size={22} className="text-text-muted" />
          </Pressable>
        ))}
      {!readOnly && open && <PhoneButton label="+ Ürün" tone="dashed" onPress={onAdd} />}
    </View>
  );
}
