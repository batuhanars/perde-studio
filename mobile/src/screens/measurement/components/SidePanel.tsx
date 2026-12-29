import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

interface SidePanelProps {
  side: 'left' | 'right';
  open: boolean;
  /** Açık genişlik (dp). */
  width: number;
  /** `usePanelSlide` değeri. */
  slide: SharedValue<number>;
  children: ReactNode;
}

/** Ölçü ekranının yan paneli: dış kutu daralır, içerik tam genişlikte kalır; kapanırken satırlar yeniden sarılmaz. */
export function SidePanel({ side, open, width, slide, children }: SidePanelProps) {
  const slideStyle = useAnimatedStyle(() => ({ width: width * slide.value }));
  return (
    <Animated.View
      style={[{ overflow: 'hidden' }, slideStyle]}
      pointerEvents={open ? 'auto' : 'none'}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!open}
    >
      <View style={[{ position: 'absolute', top: 0, bottom: 0, width }, side === 'left' ? { right: 0 } : { left: 0 }]}>{children}</View>
    </Animated.View>
  );
}
