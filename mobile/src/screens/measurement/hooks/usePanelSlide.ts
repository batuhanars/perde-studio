import { useEffect } from 'react';
import { Easing, type SharedValue, useSharedValue, withTiming } from 'react-native-reanimated';

/** Yan panelin açılıp kapanma süresi; paneldeki `.measure-slide` ile aynı. */
const PANEL_SLIDE_MS = 220;

/** Yan panelin açıklığı: 1 açık, 0 kapalı. Arayüz iş parçacığında yürür; cihazda animasyonlar kapalıysa hemen geçer. */
export function usePanelSlide(open: boolean): SharedValue<number> {
  const slide = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    slide.value = withTiming(open ? 1 : 0, { duration: PANEL_SLIDE_MS, easing: Easing.bezier(0.2, 0, 0, 1) });
  }, [open, slide]);
  return slide;
}
