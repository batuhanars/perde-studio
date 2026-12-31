import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Keyboard, Pressable, View } from 'react-native';
import { SafeAreaInsetsContext, type EdgeInsets } from 'react-native-safe-area-context';

import { SHOWS_PHONE_LAYOUT } from '../../lib/deviceLayout';
import { useMessageStore } from '../../store/messageStore';
import { TOUCH } from '../../theme/layout';
import { AppText } from '../ui/AppText';
import { MaterialIcons } from '../ui/Icon';

const FADE_MS = 180;
const EDGE = 16;
/** Telefonda alt sekme çubuğunun ve sağ alttaki ekleme düğmesinin üstünde durur. */
const PHONE_CLEARANCE = TOUCH.fieldHeight * 2 + EDGE;

/** `useSafeAreaInsets` sağlayıcı yokken fırlatır; mesaj pencere içinden de çizildiği için yokluğunu 0 sayar. */
const InsetsContext = SafeAreaInsetsContext ?? createContext<EdgeInsets | null>(null);

function useKeyboardHeight(): number {
  const [height, setHeight] = useState(() => Keyboard.metrics?.()?.height ?? 0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (event) => setHeight(event.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

function Toast({ text, bottom }: { text: string; bottom: number }) {
  const [opacity] = useState(() => new Animated.Value(0));
  const hide = useMessageStore((state) => state.hide);
  const alive = useRef(true);

  // Sistemde animasyon kapalıysa doğrudan görünür.
  useEffect(() => {
    alive.current = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (!alive.current) return;
      Animated.timing(opacity, { toValue: 1, duration: reduced ? 0 : FADE_MS, useNativeDriver: true }).start();
    });
    return () => {
      alive.current = false;
    };
  }, [opacity]);

  return (
    <View pointerEvents="box-none" className="absolute left-0 right-0 items-center px-4" style={{ bottom }}>
      <Animated.View style={{ opacity, maxWidth: 520 }}>
        <Pressable
          onPress={hide}
          accessibilityLiveRegion="polite"
          accessibilityLabel={text}
          className="flex-row items-center gap-2.5 rounded-xl border border-ready-border bg-ready-bg px-4"
          style={{ minHeight: TOUCH.fieldHeight, elevation: 8 }}
        >
          <MaterialIcons name="check-circle" size={20} className="text-ready-border" />
          <AppText className="shrink font-sans-bold text-[15px] text-ready-text">{text}</AppText>
        </Pressable>
      </Animated.View>
    </View>
  );
}

/**
 * İşlem mesajının yeri (IM1): kökte bir kez. Android `Modal`ı ayrı pencere olduğundan açık pencerede de görünsün diye
 * ortak pencere iskeletleri (`FormModal`, `BottomSheet`) `inModal` ile kendi kopyasını çizer.
 */
export function MessageHost({ inModal = false }: { inModal?: boolean }) {
  const message = useMessageStore((state) => state.message);
  const keyboard = useKeyboardHeight();
  const bottom = useContext(InsetsContext)?.bottom ?? 0;
  if (message === null) return null;
  const rest = bottom + (SHOWS_PHONE_LAYOUT && !inModal ? PHONE_CLEARANCE : EDGE);
  return <Toast key={message.id} text={message.text} bottom={keyboard > 0 ? keyboard + EDGE : rest} />;
}
