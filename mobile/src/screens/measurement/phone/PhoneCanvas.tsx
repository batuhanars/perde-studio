import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { Animated, Pressable, useWindowDimensions, View } from 'react-native';

import type { MeasureTarget } from '@shared/domain/measureTabOrder';
import type { Window } from '@shared/domain/types';

import { AppText } from '../../../components/ui/AppText';
import { TOUCH } from '../../../theme/layout';
import { WindowFrame } from '../components/WindowFrame';
import { usePhoneViewport } from './usePhoneViewport';

interface PhoneCanvasProps {
  win: Window;
  field: MeasureTarget | null;
  onSelectField: (field: MeasureTarget) => void;
  /** Sığmışken yana kaydırma: `+1` sonraki, `-1` önceki pencere. */
  onSwipe: (step: -1 | 1) => void;
  /** `null`: geri alınacak işlem yok, düğme çizilmez. */
  onUndo: (() => void) | null;
  /** `null`: tuş takımı kapalı, düğme çizilmez. */
  onCloseKeypad: (() => void) | null;
}

const ignore = () => {};

/** Küçük tuval: tek pencere, kalan yüksekliği doldurur. Çizim yalnız görüntüdür; ölçü kutuları dokunulur. */
export function PhoneCanvas({ win, field, onSelectField, onSwipe, onUndo, onCloseKeypad }: PhoneCanvasProps) {
  const boxWidth = useWindowDimensions().width;
  const viewport = usePhoneViewport(win, boxWidth, field, onSwipe);

  return (
    <View className="flex-1 bg-canvas">
      <View ref={viewport.viewRef} onLayout={viewport.onLayout} className="flex-1 overflow-hidden" {...viewport.gestureHandlers}>
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0, transformOrigin: 'top left' }, viewport.animatedStyle]}>
          <View style={{ position: 'absolute', left: viewport.padding.left, top: viewport.padding.top }}>
            <WindowFrame
              win={win}
              boxWidth={boxWidth}
              selected={false}
              editingField={field}
              onSelectField={(target) => {
                viewport.cancelTap();
                onSelectField({ windowId: win.id, ...target });
              }}
              onSelectWindow={ignore}
              onOpenNote={ignore}
              onPressLayers={ignore}
            />
          </View>
        </Animated.View>
      </View>

      {onUndo !== null && (
        <Pressable
          onPress={onUndo}
          accessibilityRole="button"
          accessibilityLabel="Geri Al"
          className="absolute bottom-2 left-2 items-center justify-center rounded-full border border-line bg-white"
          style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
        >
          <Ionicons name="arrow-undo" size={20} color="#16304E" />
        </Pressable>
      )}
      {onCloseKeypad !== null && (
        <View className="absolute inset-x-0 bottom-2 items-center" pointerEvents="box-none">
          <Pressable
            onPress={onCloseKeypad}
            accessibilityRole="button"
            accessibilityLabel="Tuş Takımını Kapat"
            className="items-center justify-center rounded-full border border-line bg-white px-5"
            style={{ height: TOUCH.rowMin }}
          >
            <MaterialIcons name="keyboard-hide" size={22} color="#16304E" />
          </Pressable>
        </View>
      )}
      {viewport.zoomed && (
        <Pressable
          onPress={viewport.fit}
          accessibilityRole="button"
          className="absolute bottom-2 right-2 items-center justify-center rounded-full border border-line bg-white px-4"
          style={{ height: TOUCH.rowMin }}
        >
          <AppText className="font-sans-semibold text-[14px] text-primary">Sığdır</AppText>
        </Pressable>
      )}
    </View>
  );
}
