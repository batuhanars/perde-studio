import { Canvas, LinearGradient, Rect, vec } from '@shopify/react-native-skia';
import { useMemo, useState } from 'react';
import { type GestureResponderEvent, Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { recentColors } from '@shared/domain/recentColors';
import { useMeasurementStore } from '../../store/measurementStore';
import { hexToHsv, hsvToHex, type Hsv } from '../../theme/colorMath';
import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';
import { AppText } from '../ui/AppText';
import { MaterialIcons } from '../ui/Icon';

interface ColorPickerModalProps {
  visible: boolean;
  title: string;
  /** Açılışta seçili renk (`#RRGGBB`); `null` = renk seçilmedi. */
  value: string | null;
  /** Tamam: seçilen büyük harf `#RRGGBB`. Temizle: `null`. İkisi de pencereyi kapatır. */
  onSelect: (hex: string | null) => void;
  onClose: () => void;
}

/** Renk tonu şeridinin gradyan durakları (60 derecelik adımlar, 360 = 0). */
const HUE_STOPS = [0, 60, 120, 180, 240, 300, 360].map((hue) => hsvToHex(hue, 1, 1));

/** Doygunluk-parlaklık alanının yükseklik / genişlik oranı ve ekran yüksekliğinden üst sınır (piksel sabiti yok). */
const AREA_HEIGHT_RATIO = 0.62;
const AREA_MAX_SCREEN_RATIO = 0.3;
/** İmleç çapı ve kutunun iç kenar boşluğu dokunma hedefinden türer. */
const CURSOR_SIZE = TOUCH.rowMin * 0.55;
const PADDING = TOUCH.rowMin * 0.5;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/**
 * Serbest renk seçici (Teslim Revize AG, kurdele rengi): doygunluk-parlaklık alanı (Skia gradyan) + renk tonu şeridi +
 * önizleme. Paket yok; dokunma RN responder ile, konum alanın içine sıkıştırılır (`onResponderTerminationRequest` false:
 * kaydırma/üst katman sürüklemeyi çalmasın). Renk seçilmeden `Tamam` pasiftir; `Temizle` rengi boşaltır (`null`).
 */
export function ColorPickerModal({ visible, title, value, onSelect, onClose }: ColorPickerModalProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.customerFormBox);
  const areaWidth = boxWidth - PADDING * 2;
  const areaHeight = Math.min(areaWidth * AREA_HEIGHT_RATIO, screenHeight * AREA_MAX_SCREEN_RATIO);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible && (
        // İçerik yalnız açıkken mount edilir: her açılışta başlangıç değeri `value`dan okunur.
        <PickerBody
          title={title}
          value={value}
          boxWidth={boxWidth}
          areaWidth={areaWidth}
          areaHeight={areaHeight}
          onSelect={onSelect}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

interface PickerBodyProps extends Pick<ColorPickerModalProps, 'title' | 'value' | 'onSelect' | 'onClose'> {
  boxWidth: number;
  areaWidth: number;
  areaHeight: number;
}

function PickerBody({ title, value, boxWidth, areaWidth, areaHeight, onSelect, onClose }: PickerBodyProps) {
  const initial = value === null ? null : hexToHsv(value);
  // Ton her zaman bir değerdir (şerit konumu); doygunluk/parlaklık yalnız renk seçilince anlamlı.
  const [hue, setHue] = useState(initial?.h ?? 0);
  const [color, setColor] = useState<Pick<Hsv, 's' | 'v'> | null>(initial === null ? null : { s: initial.s, v: initial.v });

  const hex = color === null ? null : hsvToHex(hue, color.s, color.v);
  const hueColor = hsvToHex(hue, 1, 1);

  function pickArea(event: GestureResponderEvent) {
    const { locationX, locationY } = event.nativeEvent;
    setColor({ s: clamp01(locationX / areaWidth), v: 1 - clamp01(locationY / areaHeight) });
  }

  function pickHue(event: GestureResponderEvent) {
    setHue(clamp01(event.nativeEvent.locationX / areaWidth) * 360);
    // Renk daha seçilmediyse ton dokunuşu rengi canlı tonla başlatır.
    setColor((previous) => previous ?? { s: 1, v: 1 });
  }

  const stripHeight = TOUCH.rowMin;
  // Bellekte, açılışta bir kez (PickerBody yalnız açıkken mount olur): sorgu yok.
  const orders = useMeasurementStore((state) => state.orders);
  const recent = useMemo(() => recentColors(orders), [orders]);
  const selectedHex = value === null ? null : value.toUpperCase();
  return (
    <View className="flex-1 items-center justify-center bg-black/40">
      <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: boxWidth }}>
        <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
          <AppText variant="title">{title}</AppText>
          <Pressable
            onPress={onClose}
            accessibilityLabel="Kapat"
            className="items-center justify-center rounded-xl border border-line"
            style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
          >
            <MaterialIcons name="close" size={22} className="text-text-secondary" />
          </Pressable>
        </View>

        <View className="gap-4" style={{ padding: PADDING }}>
          {recent.length > 0 && (
            <View className="gap-2">
              <AppText variant="label" className="font-sans-semibold text-[13px] text-text-secondary">
                Son kullanılanlar
              </AppText>
              <View className="flex-row flex-wrap gap-3">
                {recent.map((recentHex) => (
                  <Pressable
                    key={recentHex}
                    onPress={() => onSelect(recentHex)}
                    accessibilityRole="button"
                    accessibilityLabel={`Son kullanılan renk, ${recentHex}`}
                    className={recentHex === selectedHex ? 'rounded-full border-[3px] border-primary' : 'rounded-full border border-line-strong'}
                    style={{ width: TOUCH.rowMin, height: TOUCH.rowMin, backgroundColor: recentHex }}
                  />
                ))}
              </View>
            </View>
          )}
          <View
            accessibilityLabel="Doygunluk ve parlaklık alanı"
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={pickArea}
            onResponderMove={pickArea}
            style={{ width: areaWidth, height: areaHeight, borderRadius: 12, overflow: 'hidden' }}
          >
            <Canvas style={{ width: areaWidth, height: areaHeight }} pointerEvents="none">
              <Rect x={0} y={0} width={areaWidth} height={areaHeight}>
                <LinearGradient start={vec(0, 0)} end={vec(areaWidth, 0)} colors={['#FFFFFF', hueColor]} />
              </Rect>
              <Rect x={0} y={0} width={areaWidth} height={areaHeight}>
                <LinearGradient start={vec(0, 0)} end={vec(0, areaHeight)} colors={['#00000000', '#000000']} />
              </Rect>
            </Canvas>
            {color !== null && (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: color.s * areaWidth - CURSOR_SIZE / 2,
                  top: (1 - color.v) * areaHeight - CURSOR_SIZE / 2,
                  width: CURSOR_SIZE,
                  height: CURSOR_SIZE,
                  borderRadius: CURSOR_SIZE / 2,
                  borderWidth: 3,
                  borderColor: '#FFFFFF',
                  backgroundColor: hex ?? 'transparent',
                }}
              />
            )}
          </View>

          <View
            accessibilityLabel="Renk tonu"
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={pickHue}
            onResponderMove={pickHue}
            style={{ width: areaWidth, height: stripHeight, borderRadius: 12, overflow: 'hidden' }}
          >
            <Canvas style={{ width: areaWidth, height: stripHeight }} pointerEvents="none">
              <Rect x={0} y={0} width={areaWidth} height={stripHeight}>
                <LinearGradient start={vec(0, 0)} end={vec(areaWidth, 0)} colors={HUE_STOPS} />
              </Rect>
            </Canvas>
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: (hue / 360) * areaWidth - CURSOR_SIZE / 2,
                top: (stripHeight - CURSOR_SIZE) / 2,
                width: CURSOR_SIZE,
                height: CURSOR_SIZE,
                borderRadius: CURSOR_SIZE / 2,
                borderWidth: 3,
                borderColor: '#FFFFFF',
                backgroundColor: hueColor,
              }}
            />
          </View>

          <View className="flex-row items-center gap-3">
            <View
              accessibilityLabel="Seçilen renk önizlemesi"
              className="rounded-xl border border-line-strong"
              style={{ width: TOUCH.rowMax, height: TOUCH.rowMax, backgroundColor: hex ?? '#FFFFFF' }}
            />
            <AppText variant="body" className="font-sans-semibold text-[15px] text-text-secondary">
              {hex ?? 'Renk seçilmedi'}
            </AppText>
          </View>
        </View>

        <View className="flex-row gap-3 border-t border-line p-5">
          <Pressable
            onPress={() => onSelect(null)}
            accessibilityLabel="Temizle"
            className="flex-1 items-center justify-center rounded-xl border border-line-strong bg-white"
            style={{ minHeight: TOUCH.buttonMin, maxHeight: TOUCH.buttonMax }}
          >
            <AppText variant="body" className="font-sans-bold text-[17px] text-text-secondary">
              Temizle
            </AppText>
          </Pressable>
          <Pressable
            onPress={() => hex !== null && onSelect(hex)}
            disabled={hex === null}
            accessibilityLabel="Tamam"
            accessibilityState={{ disabled: hex === null }}
            className={hex === null ? 'flex-1 items-center justify-center rounded-xl bg-primary/40' : 'flex-1 items-center justify-center rounded-xl bg-primary'}
            style={{ minHeight: TOUCH.buttonMin, maxHeight: TOUCH.buttonMax }}
          >
            <AppText variant="body" className="font-sans-bold text-[17px] text-white">
              Tamam
            </AppText>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
