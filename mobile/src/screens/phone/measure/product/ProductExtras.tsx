import { Pressable, View } from 'react-native';

import { optionsFormRows } from '@shared/domain/optionsForm';
import { isMechanicalLayer, rustikChoices } from '@shared/domain/product';
import { optionsSummary } from '@shared/domain/productOptions';
import type { ProductSectionKey } from '@shared/domain/quickProductPage';
import { quickProductChipOf } from '@shared/domain/quickProducts';
import type { ProductLayer, Window } from '@shared/domain/types';
import { AppText } from '../../../../components/ui/AppText';
import { useMeasurementStore } from '../../../../store/measurementStore';
import { TOUCH } from '../../../../theme/layout';
import { LayerCalcCard } from '../../../measurement/components/LayerCalcCard';
import { ProductOptionsContent } from '../../../measurement/components/ProductOptionsContent';
import { ToggleSwitch } from '../../../measurement/components/ToggleSwitch';
import { PhoneButton } from '../../PhoneButton';
import { WindowNote } from '../WindowNote';
import { ProductChip } from './ProductChip';
import { ProductSection } from './ProductSection';

interface ProductExtrasProps {
  win: Window;
  main: ProductLayer;
  layer: ProductLayer;
  readOnly: boolean;
  section: ProductSectionKey | null;
  onToggle: (section: ProductSectionKey) => void;
  onFocusText: () => void;
  onAnother: (chipKey: string) => void;
}

const store = () => useMeasurementStore.getState();

/** Ek kalemler, rustikte takılacak perdeler, seçenekler, not ve diğer. */
export function ProductExtras({ win, main, layer, readOnly, section, onToggle, onFocusText, onAnother }: ProductExtrasProps) {
  const addonCount = layer.addons.length;
  const curtains = main.type === 'rustik' ? rustikChoices(win.productLayers, main.id) : [];
  const attached: readonly string[] = main.type === 'rustik' ? main.attachedLayerIds : [];
  const glasses = win.widthSegments.filter((segment) => segment.kind === 'glass');
  const chip = quickProductChipOf(win, main);
  const curtainSummary =
    curtains
      .filter((choice) => attached.includes(choice.layer.id))
      .map((choice) => choice.label)
      .join(', ') || 'Seçilmedi';

  function toggleCurtain(id: string) {
    const next = attached.includes(id) ? attached.filter((other) => other !== id) : [...attached, id];
    store().setRustikAttachments(win.id, main.id, next);
  }

  return (
    <>
      <ProductSection
        title="Ek kalemler"
        summary={addonCount === 0 ? 'Yok' : `${addonCount} kalem`}
        open={section === 'addons'}
        onToggle={() => onToggle('addons')}
      >
        <LayerCalcCard
          key={layer.id}
          windowId={win.id}
          layer={layer}
          readOnly={readOnly}
          cardClassName="rounded-xl border border-line-soft bg-white"
          titleClassName="font-sans-bold text-[12px] text-text-label"
        />
      </ProductSection>

      {main.type === 'rustik' && (
        <ProductSection title="Takılacak perdeler" summary={curtainSummary} open={section === 'curtains'} onToggle={() => onToggle('curtains')}>
          <View className="flex-row flex-wrap gap-2">
            {curtains.map((choice) => (
              <ProductChip
                key={choice.layer.id}
                label={choice.taken ? `${choice.label} (başka rustikte)` : choice.label}
                on={attached.includes(choice.layer.id)}
                disabled={readOnly || choice.taken}
                onPress={() => toggleCurtain(choice.layer.id)}
              />
            ))}
          </View>
        </ProductSection>
      )}

      {optionsFormRows(win, main).length > 0 && (
        <ProductSection
          title="Seçenekler"
          summary={optionsSummary(main) || 'Seçilmedi'}
          open={section === 'options'}
          onToggle={() => onToggle('options')}
        >
          <View pointerEvents={readOnly ? 'none' : 'auto'} style={{ opacity: readOnly ? 0.6 : 1 }}>
            <ProductOptionsContent win={win} layer={main} />
          </View>
        </ProductSection>
      )}

      <ProductSection
        title="Not ve diğer"
        summary={layer.included ? (layer.note ?? '') : 'Dahil değil'}
        open={section === 'other'}
        onToggle={() => onToggle('other')}
      >
        <WindowNote key={layer.id} windowId={win.id} layerId={layer.id} note={layer.note} readOnly={readOnly} onFocus={onFocusText} />
        <Pressable
          onPress={() => store().setLayerIncluded(win.id, layer.id, !layer.included)}
          disabled={readOnly}
          accessibilityRole="switch"
          accessibilityLabel="Siparişe dahil"
          accessibilityState={{ checked: layer.included, disabled: readOnly }}
          className="flex-row items-center justify-between gap-3"
          style={{ minHeight: TOUCH.rowMin }}
        >
          <AppText className="font-sans-semibold text-[15px]">Siparişe dahil</AppText>
          <ToggleSwitch on={layer.included} />
        </Pressable>
        {isMechanicalLayer(main) && glasses.length > 1 && (
          <View className="gap-1.5">
            <AppText className="font-sans-semibold text-[14px] text-text-secondary">Hangi cam</AppText>
            <View className="flex-row flex-wrap gap-2">
              {glasses.map((glass, index) => (
                <ProductChip
                  key={glass.id}
                  label={`Cam ${index + 1}`}
                  on={glass.id === main.segmentId}
                  disabled={readOnly}
                  onPress={() => store().setMechanicalSegment(win.id, main.id, glass.id)}
                />
              ))}
            </View>
          </View>
        )}
        {chip !== null && !readOnly && (
          <PhoneButton label={`Bir ${chip.label} daha ekle`} tone="outline" onPress={() => onAnother(chip.key)} />
        )}
      </ProductSection>
    </>
  );
}
