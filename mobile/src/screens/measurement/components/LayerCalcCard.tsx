import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ActionMenu } from '../../../components/shared/ActionMenu';
import { LineItemFormBox } from '../../../components/shared/LineItemFormBox';
import type { Rect } from '../../../components/shared/keypadPosition';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { layerCalcLines, type LayerCalcLine } from '@shared/domain/layerCalc';
import { formatMoney } from '@shared/domain/pricing';
import type { LayerAddon, ProductLayer } from '@shared/domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';

interface LayerCalcCardProps {
  windowId: string;
  layer: ProductLayer;
  /** Kart zemini ve kenarı (`PricingModal` ile aynı). */
  cardClassName: string;
  titleClassName: string;
  /** Telefonun salt okunur ürün sayfası: kalem eklenmez, düzenlenmez. */
  readOnly?: boolean;
}

/**
 * "Hesap" kartı (Teslim Revize AO2/12): katmanın hesap satırları (`layerCalcLines`, tek kaynak) ve Toplam; altında "+ Ek Kalem".
 * Taban satırı (ürün tipi) düzenlenmez; ek kalem satırı "+" ile başlar ve ⋮ Düzenle / Kaldır menüsü taşır (L6'daki
 * `LayerAddonsSection`ın menüsü, davranış aynı). Form `LineItemFormBox` (aksesuar formuyla ortak), "Katalogdan Seç" yan ürün
 * kataloğunu açar. Değişiklikler anında store'a yazılır; motor/otomasyon seçimi kalemi kendisi kurar (`source: 'drive'`).
 * Toplama girmeyen satır soluk, tutar yerinde "toplama girmedi".
 */
export function LayerCalcCard({ windowId, layer, cardClassName, titleClassName, readOnly = false }: LayerCalcCardProps) {
  const addLayerAddon = useMeasurementStore((state) => state.addLayerAddon);
  const updateLayerAddon = useMeasurementStore((state) => state.updateLayerAddon);
  const removeLayerAddon = useMeasurementStore((state) => state.removeLayerAddon);
  // Form: `null` kapalı, `'new'` yeni kalem, aksi halde düzenlenen kalemin kimliği.
  const [form, setForm] = useState<'new' | string | null>(null);
  const [menu, setMenu] = useState<{ addon: LayerAddon; anchor: Rect } | null>(null);
  const editing = form === null || form === 'new' ? null : (layer.addons.find((addon) => addon.id === form) ?? null);

  const calc = layerCalcLines(layer);

  return (
    <>
      <AppText variant="label" className={titleClassName}>
        Hesap
      </AppText>
      <View className={`${cardClassName} p-3.5`}>
        {calc.lines.map((line) => (
          <CalcRow key={line.addonId ?? 'base'} line={line} readOnly={readOnly} onOpenMenu={(anchor) => {
            const addon = layer.addons.find((candidate) => candidate.id === line.addonId);
            if (addon !== undefined) setMenu({ addon, anchor });
          }} />
        ))}
        <View className="mt-1 flex-row items-baseline justify-between gap-2 border-t border-line-soft pt-2.5">
          <AppText variant="body" className="font-sans-bold text-base text-text">
            Toplam
          </AppText>
          <AppText variant="measurement" className="font-num-bold text-[20px] text-text" numberOfLines={1}>
            {formatMoney(calc.total)}
          </AppText>
        </View>
      </View>
      {!readOnly && <Pressable
        onPress={() => setForm('new')}
        accessibilityLabel="Ek Kalem"
        className="items-center justify-center rounded-xl border-[1.5px] border-dashed border-add-border bg-add-bg"
        style={{ height: TOUCH.buttonMin }}
      >
        <AppText variant="body" className="font-sans-bold text-base text-primary">
          + Ek Kalem
        </AppText>
      </Pressable>}

      <LineItemFormBox
        visible={form === 'new' || editing !== null}
        title={editing === null ? 'Yeni Ek Kalem' : 'Ek Kalemi Düzenle'}
        initial={editing === null ? null : { name: editing.name, unit: editing.unit, quantity: editing.quantity, unitPrice: editing.unitPrice }}
        initialKey={editing?.id ?? null}
        category="side_product"
        pickTitle="Yan Ürün Kataloğu"
        onSave={(input) => (editing === null ? addLayerAddon(windowId, layer.id, input) : updateLayerAddon(windowId, layer.id, editing.id, input))}
        onClose={() => setForm(null)}
      />

      {menu !== null && (
        <ActionMenu
          anchorRect={menu.anchor}
          rows={[
            {
              label: 'Düzenle',
              icon: 'edit',
              onPress: () => {
                setForm(menu.addon.id);
                setMenu(null);
              },
            },
            {
              label: 'Kaldır',
              icon: 'delete',
              danger: true,
              onPress: () => {
                removeLayerAddon(windowId, layer.id, menu.addon.id);
                setMenu(null);
              },
            },
          ]}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  );
}

/**
 * Hesap satırı: üstte ad (ek kalemde "+ " önekiyle; uzun ad sarar, kesilmez), altında `miktar × fiyat` solda, tutar sağa yaslı.
 * Taban satırının ⋮'su yok; toplama girmeyen satır soluk ve tutar yerinde "toplama girmedi".
 */
function CalcRow({ line, readOnly, onOpenMenu }: { line: LayerCalcLine; readOnly: boolean; onOpenMenu: (anchor: Rect) => void }) {
  const moreRef = useRef<View>(null);
  const isAddon = line.addonId !== null;
  return (
    <View className={line.counted ? 'flex-row items-center gap-1 py-1.5' : 'flex-row items-center gap-1 py-1.5 opacity-50'}>
      <View className="min-w-0 flex-1">
        <AppText variant="body" className="font-sans-bold text-[14.5px] text-text">
          {isAddon ? `+ ${line.name}` : line.name}
        </AppText>
        <View className="flex-row items-baseline justify-between gap-2">
          <AppText variant="measurement" className="shrink font-num-medium text-[14px] text-text-muted">
            {`${line.quantityText} × ${line.priceText}`}
          </AppText>
          <AppText variant="measurement" className="font-num-semibold text-[14px] text-text" style={{ textAlign: 'right' }}>
            {line.counted ? `= ${line.totalText}` : line.totalText}
          </AppText>
        </View>
      </View>
      {isAddon && !readOnly && (
        <Pressable
          ref={moreRef}
          onPress={() => moreRef.current?.measureInWindow((x, y, width, height) => onOpenMenu({ x, y, width, height }))}
          accessibilityLabel={`${line.name} seçenekleri`}
          className="items-center justify-center rounded-full"
          style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
        >
          <MaterialIcons name="more-vert" size={20} className="text-text-muted" />
        </Pressable>
      )}
    </View>
  );
}
