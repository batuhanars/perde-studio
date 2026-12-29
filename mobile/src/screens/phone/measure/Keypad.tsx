import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { quickProductChips } from '@shared/domain/quickProducts';
import { AppText } from '../../../components/ui/AppText';
import { TOUCH } from '../../../theme/layout';
import { PhoneButton } from '../PhoneButton';
import { KeypadPanel } from './KeypadPanel';
import { fieldTitle } from './measureFields';
import type { useQuickMeasure } from './useQuickMeasure';

/** Ürün çiplerinin ekranda kaplayabileceği en büyük pay. */
const CHIPS_MAX_SCREEN_RATIO = 0.34;

interface KeypadProps {
  quick: ReturnType<typeof useQuickMeasure>;
  onNote: (windowId: string) => void;
  onCopy: (windowId: string) => void;
  /** Eklenen ürünün sayfasını açar. */
  onProduct: (layerId: string) => void;
}

/** Ölçü ekranının tuş takımı. Ölçüsü biten pencerede ürün çipleri, Not · Aynısından · + Pencere. */
export function Keypad({ quick, onNote, onCopy, onProduct }: KeypadProps) {
  const { height } = useWindowDimensions();
  const { active, activeWindow: win, room } = quick;
  if (active === null || win === null || room === null) return null;

  const { field } = active;
  const segment = field.kind === 'width' ? win.widthSegments.find((candidate) => candidate.id === field.segmentId) : undefined;
  const lastKey =
    segment?.kind === 'wall' && win.widthSegments.length > 1
      ? { label: 'Duvar yok', tone: 'alt' as const, onPress: quick.dropActiveWall }
      : field.kind === 'height' && field.side === 'right' && win.leftHeight !== null
        ? { label: 'Solla aynı', tone: 'alt' as const, onPress: quick.sameAsLeft }
        : undefined;
  const title = fieldTitle(room.name, room.windows.indexOf(win) + 1, win, field);

  function addProduct(windowId: string, key: string) {
    const added = quick.addProduct(windowId, key);
    if (added !== null) onProduct(added);
  }

  return (
    <KeypadPanel
      title={title}
      onClose={quick.close}
      onKey={quick.press}
      onSkip={quick.skip}
      onNext={quick.next}
      lastKey={lastKey}
    >
      {field.kind === 'done' ? (
        <View className="gap-2">
          <ScrollView style={{ maxHeight: height * CHIPS_MAX_SCREEN_RATIO }} contentContainerClassName="flex-row flex-wrap gap-2">
            {quickProductChips(win).map((chip) => (
              <Pressable
                key={chip.key}
                onPress={() => addProduct(win.id, chip.key)}
                accessibilityRole="button"
                className={`justify-center rounded-xl border-[1.5px] px-3 ${chip.count > 0 ? 'border-primary bg-primary-light' : 'border-line-strong bg-white'}`}
                style={{ minHeight: TOUCH.rowMin }}
              >
                <AppText className="font-sans-bold text-[15px]">{chip.count > 0 ? `${chip.label} (${chip.count})` : chip.label}</AppText>
              </Pressable>
            ))}
          </ScrollView>
          <View className="flex-row gap-2">
            <PhoneButton label="Not" tone="outline" onPress={() => onNote(win.id)} />
            <PhoneButton label="Aynısından" tone="outline" grow onPress={() => onCopy(win.id)} />
            <PhoneButton label="+ Pencere" grow onPress={quick.addWindow} />
          </View>
        </View>
      ) : undefined}
    </KeypadPanel>
  );
}
