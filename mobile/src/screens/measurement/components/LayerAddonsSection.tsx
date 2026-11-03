import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ActionMenu } from '../../../components/shared/ActionMenu';
import { LineItemFormBox } from '../../../components/shared/LineItemFormBox';
import type { Rect } from '../../../components/shared/keypadPosition';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { addonTotal, formatMoney, formatMoneyAmount, formatQuantity } from '../../../domain/pricing';
import type { LayerAddon, ProductLayer } from '../../../domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';

interface LayerAddonsSectionProps {
  windowId: string;
  layer: ProductLayer;
  /** Bölüm başlığı numarası ("3 · Ek Kalemler"). */
  title: string;
  /** Kart zemini ve kenarı (`PricingModal` ile aynı). */
  cardClassName: string;
  titleClassName: string;
}

/**
 * "Ek Kalemler" bölümü (Teslim Revize L6/4): katmana bağlı ayrı fiyatlı satırlar (motor, ek parça).
 * Satır: ad, miktar × birim fiyat (= tutar), ⋮ Düzenle / Kaldır; altta "+ Ek Kalem". Form `LineItemFormBox`
 * (aksesuar formuyla ortak), "Katalogdan Seç" yan ürün kataloğunu açar. Değişiklikler anında store'a yazılır;
 * motor/otomasyon seçimi kalemi kendisi kurar (`source: 'drive'`, birim fiyat boş: elle girilir).
 */
export function LayerAddonsSection({ windowId, layer, title, cardClassName, titleClassName }: LayerAddonsSectionProps) {
  const addLayerAddon = useMeasurementStore((state) => state.addLayerAddon);
  const updateLayerAddon = useMeasurementStore((state) => state.updateLayerAddon);
  const removeLayerAddon = useMeasurementStore((state) => state.removeLayerAddon);
  // Form: `null` kapalı, `'new'` yeni kalem, aksi halde düzenlenen kalemin kimliği.
  const [form, setForm] = useState<'new' | string | null>(null);
  const [menu, setMenu] = useState<{ addon: LayerAddon; anchor: Rect } | null>(null);
  const editing = form === null || form === 'new' ? null : (layer.addons.find((addon) => addon.id === form) ?? null);

  return (
    <>
      <AppText variant="label" className={titleClassName}>
        {title}
      </AppText>
      <View className={`${cardClassName} gap-2 p-3.5`}>
        {layer.addons.map((addon) => (
          <AddonRow key={addon.id} addon={addon} onOpenMenu={(anchor) => setMenu({ addon, anchor })} />
        ))}
        <Pressable
          onPress={() => setForm('new')}
          accessibilityLabel="Ek Kalem"
          className="items-center justify-center rounded-xl border-[1.5px] border-dashed border-add-border bg-add-bg"
          style={{ height: TOUCH.buttonMin }}
        >
          <AppText variant="body" className="font-sans-bold text-base text-primary">
            + Ek Kalem
          </AppText>
        </Pressable>
      </View>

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

function AddonRow({ addon, onOpenMenu }: { addon: LayerAddon; onOpenMenu: (anchor: Rect) => void }) {
  const moreRef = useRef<View>(null);
  const total = addonTotal(addon);
  return (
    <View className="flex-row items-center gap-2 rounded-[10px] border border-line-faint bg-surface px-3 py-1.5" style={{ minHeight: TOUCH.rowMax }}>
      <View className="min-w-0 flex-1">
        <AppText variant="body" className="font-sans-bold text-[14.5px] text-text" numberOfLines={2}>
          {addon.name}
        </AppText>
        <AppText variant="measurement" className="font-num-medium text-[14px] text-text-muted" numberOfLines={2}>
          {`${formatQuantity(addon.quantity, addon.unit)} × ${addon.unitPrice === null ? '—' : formatMoneyAmount(addon.unitPrice)} = ${total === null ? '—' : formatMoney(total)}`}
        </AppText>
      </View>
      <Pressable
        ref={moreRef}
        onPress={() => moreRef.current?.measureInWindow((x, y, width, height) => onOpenMenu({ x, y, width, height }))}
        accessibilityLabel={`${addon.name} seçenekleri`}
        className="items-center justify-center rounded-full"
        style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
      >
        <MaterialIcons name="more-vert" size={20} className="text-text-muted" />
      </Pressable>
    </View>
  );
}
