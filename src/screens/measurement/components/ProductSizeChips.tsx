import { useRef } from 'react';
import { Pressable, View } from 'react-native';

import type { Rect } from '../../../components/shared/keypadPosition';
import type { Measurement } from '../../../domain/types';
import { MeasurementChip } from './MeasurementChip';
import type { LayerPlacement } from './productLayerGeometry';

export type ProductAxis = 'width' | 'height';

interface ProductSizeChipsProps {
  /** Yalnız kendi ölçüsü olan katmanların (fon, mekanikler) yerleşimleri. */
  placements: readonly LayerPlacement[];
  /** Katman id → ölçüler. */
  sizes: ReadonlyMap<string, { width: Measurement; height: Measurement }>;
  /** Tuş takımıyla şu an düzenlenen ürün alanı; yoksa `null`. */
  editing: { layerId: string; axis: ProductAxis } | null;
  onSelect: (layerId: string, axis: ProductAxis, rect: Rect) => void;
}

/**
 * Fon ve mekaniklerin ölçü çipleri (Ölçü Modeli v2 §3g): şeklin İÇİNDE,
 * ortada, üstte genişlik altta yükseklik. Düzenleme yeri tuvaldir (F0-10:
 * panel sayı kutusu tutmaz). `MeasurementChip` ve 44pt hedef aynen; şekil
 * çipten darsa çip taşar, küçültülmez (çözüm zoom).
 *
 * Her çip için ayrı native ref (`measureInWindow` çipin KENDİ ekran konumunu
 * verir, tuş takımı oradan konumlanır) — `WindowFrame`in genişlik
 * çipleriyle aynı desen, `katman-eksen` anahtarlı ref deposu.
 */
export function ProductSizeChips({ placements, sizes, editing, onSelect }: ProductSizeChipsProps) {
  const chipRefs = useRef<Record<string, View | null>>({});

  function handlePress(layerId: string, axis: ProductAxis) {
    chipRefs.current[`${layerId}-${axis}`]?.measureInWindow((x, y, width, height) => {
      onSelect(layerId, axis, { x, y, width, height });
    });
  }

  return (
    <>
      {placements.map((placement) => {
        const size = sizes.get(placement.id);
        if (size === undefined) return null;
        return (
          <View
            key={placement.id}
            pointerEvents="box-none"
            style={{
              position: 'absolute',
              left: placement.x,
              top: placement.y,
              width: placement.width,
              height: placement.height,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {(['width', 'height'] as const).map((axis) => (
              <Pressable
                key={axis}
                ref={(node) => {
                  chipRefs.current[`${placement.id}-${axis}`] = node;
                }}
                onPress={() => handlePress(placement.id, axis)}
              >
                <MeasurementChip
                  value={size[axis]}
                  accent={axis === 'width' ? 'bottom' : 'left'}
                  numberSize="md"
                  selected={editing?.layerId === placement.id && editing.axis === axis}
                />
              </Pressable>
            ))}
          </View>
        );
      })}
    </>
  );
}
