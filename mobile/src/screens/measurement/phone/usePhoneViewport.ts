import { useEffect, useRef, useState } from 'react';
import type { GestureResponderEvent, LayoutChangeEvent, View } from 'react-native';

import type { MeasureTarget } from '@shared/domain/measureTabOrder';
import type { Window } from '@shared/domain/types';
import { windowFrameHeight, windowWidthUnits } from '@shared/drawing/windowWidth';

import { PHONE_CANVAS_PADDING_RATIO } from '../../../theme/layout';
import { type CanvasPoint, windowsContentBounds } from '../components/windowLayoutGeometry';
import { useCanvasViewport, type Viewport } from '../hooks/useCanvasViewport';
import { fieldKey } from './phoneFields';
import { clampToContent, fieldRect, focusViewport, isFitted, swipeStep } from './phoneViewport';
import { createTapTracker } from './tapTracker';

/** Sığdırmanın ve parmakla küçültmenin alt sınırı; 12 parçalı pencere dar ekrana ~0,3'te sığar. */
const PHONE_MIN_SCALE = 0.1;
const DOUBLE_TAP_SCALE = 1.7;
const noMove = () => {};

/**
 * Telefon tuvalinin görüntüsü: tabletin `useCanvasViewport`u (kaydırma, iki parmak, sığdır) tek pencereyle
 * kullanılır; üstüne sığdırma/alana kayma, çift dokunma ve sığmışken yana kaydırma eklenir.
 */
export function usePhoneViewport(win: Window, boxWidth: number, field: MeasureTarget | null, onSwipe: (step: -1 | 1) => void) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [zoomed, setZoomed] = useState(false);
  const viewRef = useRef<View>(null);
  const viewOriginRef = useRef<CanvasPoint>({ x: 0, y: 0 });
  const fitRef = useRef<Viewport>({ scale: 1, x: 0, y: 0 });
  const userZoomedRef = useRef(false);
  const windowIdRef = useRef(win.id);
  const tracker = useRef(createTapTracker()).current;

  const inset = boxWidth * PHONE_CANVAS_PADDING_RATIO;
  const padding = { top: inset, right: inset, bottom: inset, left: inset };
  // Ekranda tek pencere: tablette kayıtlı tuval konumu burada kullanılmaz.
  const positioned = [
    {
      id: win.id,
      canvasPosition: { x: 0, y: 0 },
      widthUnits: windowWidthUnits(win, boxWidth),
      heightUnits: windowFrameHeight(win, boxWidth) / boxWidth,
    },
  ];
  const content = windowsContentBounds(positioned, boxWidth, padding);

  const viewport = useCanvasViewport({
    windows: positioned,
    selectedWindowId: null,
    boxWidth,
    padding,
    viewOriginRef,
    onMoveWindow: noMove,
    windowDragDisabled: true,
    minScale: PHONE_MIN_SCALE,
    focusInViewCoords: true,
    constrain: (next) => clampToContent(next, content, size),
    isPanLocked: () => isFitted(viewport.getViewport().scale, fitRef.current.scale),
    onGestureEnd: ({ mode, dx, dy }) => {
      const fitted = isFitted(viewport.getViewport().scale, fitRef.current.scale);
      if (mode === 'pan' && fitted) {
        const step = swipeStep(dx, dy);
        if (step !== 0) onSwipe(step);
        return;
      }
      userZoomedRef.current = !fitted;
      if (fitted) viewport.fit(size.width, size.height);
    },
  });

  useEffect(
    () => viewport.subscribeViewport((next) => setZoomed(!isFitted(next.scale, fitRef.current.scale))),
    [viewport.subscribeViewport]
  );

  // Pencere, ölçü, görüntü alanı ya da seçili alan değişince: sığdır (kullanıcı büyütmediyse) ve alana kay.
  const activeKey = field === null ? null : fieldKey(field);
  useEffect(() => {
    if (size.width <= 0 || size.height <= 0) return;
    if (windowIdRef.current !== win.id) {
      windowIdRef.current = win.id;
      userZoomedRef.current = false;
    }
    const current = viewport.getViewport();
    fitRef.current = viewport.fit(size.width, size.height);
    let next = userZoomedRef.current ? current : fitRef.current;
    const rect = field === null ? null : fieldRect(win, boxWidth, field, padding);
    if (rect !== null) next = focusViewport(next, rect, content, size);
    viewport.setViewport(next);
  }, [win, activeKey, size.width, size.height, boxWidth]);

  function fit() {
    userZoomedRef.current = false;
    viewport.fit(size.width, size.height);
  }

  function onDoubleTap(pageX: number, pageY: number) {
    if (!isFitted(viewport.getViewport().scale, fitRef.current.scale)) {
      fit();
      return;
    }
    userZoomedRef.current = true;
    const target = Math.max(DOUBLE_TAP_SCALE, fitRef.current.scale * 2);
    viewport.zoomTo(target, pageX - viewOriginRef.current.x, pageY - viewOriginRef.current.y);
  }

  function onLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setSize({ width, height });
    viewRef.current?.measureInWindow((x, y) => {
      viewOriginRef.current = { x, y };
    });
  }

  /** Ham dokunma olayları: hareketi yakalamaz, yalnız çift dokunmayı ayırır. */
  const touchHandlers = {
    onTouchStart: ({ nativeEvent }: GestureResponderEvent) =>
      tracker.start(nativeEvent.pageX, nativeEvent.pageY, nativeEvent.touches.length),
    onTouchMove: ({ nativeEvent }: GestureResponderEvent) =>
      tracker.move(nativeEvent.pageX, nativeEvent.pageY, nativeEvent.touches.length),
    onTouchEnd: ({ nativeEvent }: GestureResponderEvent) => {
      if (tracker.end(nativeEvent.pageX, nativeEvent.pageY)) onDoubleTap(nativeEvent.pageX, nativeEvent.pageY);
    },
  };

  return {
    viewRef,
    onLayout,
    gestureHandlers: { ...viewport.panHandlers, ...touchHandlers },
    animatedStyle: viewport.animatedStyle,
    padding,
    zoomed,
    fit,
    /** Ölçü kutusuna dokunuş çift dokunma sayılmaz. */
    cancelTap: tracker.cancel,
  };
}
