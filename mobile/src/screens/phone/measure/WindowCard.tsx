import type { Ref } from 'react';
import { Pressable, View } from 'react-native';

import { parseNum, segmentLabel, totalWidth, formatMeasurement } from '@shared/domain/measurement';
import type { QuickField } from '@shared/domain/quickMeasure';
import type { CurtainSide, Window } from '@shared/domain/types';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';
import { PhoneButton } from '../PhoneButton';
import { MeasureField } from './MeasureField';
import type { useQuickMeasure } from './useQuickMeasure';
import { WindowNote } from './WindowNote';
import { WindowProducts } from './WindowProducts';

interface WindowCardProps {
  win: Window;
  number: number;
  quick: ReturnType<typeof useQuickMeasure>;
  readOnly: boolean;
  activeRef: Ref<View>;
  noteFocusRequested: boolean;
  onNoteFocusHandled: () => void;
  productsOpen: boolean;
  onFoldProducts: (windowId: string) => void;
  onProduct: (layerId: string) => void;
}

const HEIGHT_FIELDS: ReadonlyArray<{ side: CurtainSide; label: string }> = [
  { side: 'left', label: 'Sol yük.' },
  { side: 'right', label: 'Sağ yük.' },
];

function IconButton({ label, icon, onPress }: { label: string; icon: 'delete' | 'close' | 'arrow-upward'; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="items-center justify-center rounded-xl border border-line bg-white"
      style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
    >
      <MaterialIcons name={icon} size={20} className="text-text-muted" />
    </Pressable>
  );
}

/** Pencere kartı: Duvar/Cam satırları, toplam, sol ve sağ yükseklik, not, perdeler. */
export function WindowCard({
  win,
  number,
  quick,
  readOnly,
  activeRef,
  noteFocusRequested,
  onNoteFocusHandled,
  productsOpen,
  onFoldProducts,
  onProduct,
}: WindowCardProps) {
  const active = quick.active?.windowId === win.id ? quick.active.field : null;
  const editing = (matches: (field: QuickField) => boolean) => (active !== null && matches(active) ? quick.text : null);

  // Toplam, yazılmakta olan sayıyı da sayar.
  const segments = win.widthSegments.map((segment) =>
    active?.kind === 'width' && active.segmentId === segment.id && quick.typed
      ? { ...segment, width: parseNum(quick.text.replace(/,$/, '')) }
      : segment
  );

  return (
    <View className="gap-2 rounded-2xl border border-line bg-surface-raised p-3">
      <View className="flex-row items-center justify-between">
        <AppText variant="title" className="text-[17px]">{`Pencere ${number}`}</AppText>
        {!readOnly && <IconButton label={`Pencere ${number}, sil`} icon="delete" onPress={() => quick.removeWindow(win.id)} />}
      </View>

      {win.widthSegments.map((segment, index) => (
        <View key={segment.id} className="gap-1">
          <View className="flex-row items-center gap-2">
            <MeasureField
              label={segmentLabel(segment)}
              value={segment.width}
              editing={editing((field) => field.kind === 'width' && field.segmentId === segment.id)}
              fresh={!quick.typed}
              wall={segment.kind === 'wall'}
              disabled={readOnly}
              onPress={() => quick.open(win.id, { kind: 'width', segmentId: segment.id })}
              activeRef={activeRef}
            />
            {!readOnly && win.widthSegments.length > 1 && (
              <>
                {index === 0 ? (
                  <View style={{ width: TOUCH.rowMin }} />
                ) : (
                  <IconButton
                    label={`${index + 1}. parçayı yukarı taşı`}
                    icon="arrow-upward"
                    onPress={() => quick.moveSegmentUp(win.id, segment.id)}
                  />
                )}
                <IconButton label={`${index + 1}. parçayı sil`} icon="close" onPress={() => quick.removeSegment(win.id, segment.id)} />
              </>
            )}
          </View>
          {segment.note !== null && <AppText variant="subtitle">{segment.note}</AppText>}
        </View>
      ))}

      {!readOnly && (
        <View className="flex-row gap-2">
          <PhoneButton label="+ Duvar" tone="dashed" grow onPress={() => quick.addSegment(win.id, 'wall')} />
          <PhoneButton label="+ Cam" tone="dashed" grow onPress={() => quick.addSegment(win.id, 'glass')} />
        </View>
      )}

      <View className="flex-row items-center justify-between px-1">
        <AppText className="font-sans-semibold text-[15px] text-text-secondary">Toplam</AppText>
        <AppText className="font-num-bold text-[22px]">{formatMeasurement(totalWidth(segments))}</AppText>
      </View>

      <View className="flex-row gap-2">
        {HEIGHT_FIELDS.map(({ side, label }) => (
          <MeasureField
            key={side}
            label={label}
            value={side === 'left' ? win.leftHeight : win.rightHeight}
            editing={editing((field) => field.kind === 'height' && field.side === side)}
            fresh={!quick.typed}
            disabled={readOnly}
            onPress={() => quick.open(win.id, { kind: 'height', side })}
            activeRef={activeRef}
          />
        ))}
      </View>

      {(!readOnly || win.note !== null) && (
        <WindowNote
          windowId={win.id}
          note={win.note}
          readOnly={readOnly}
          focusRequested={noteFocusRequested}
          onFocusHandled={onNoteFocusHandled}
          onFocus={quick.close}
        />
      )}

      <WindowProducts
        win={win}
        open={productsOpen || active?.kind === 'done'}
        readOnly={readOnly}
        onFold={() => onFoldProducts(win.id)}
        onProduct={onProduct}
        onAdd={() => quick.open(win.id, { kind: 'done' })}
      />
    </View>
  );
}
