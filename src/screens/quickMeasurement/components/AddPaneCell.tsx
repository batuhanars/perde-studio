import { useRef } from 'react';
import { Pressable, View } from 'react-native';

import type { Rect } from '../../../components/shared/keypadPosition';
import { AppText } from '../../../components/ui/AppText';

interface AddPaneCellProps {
  width: number;
  /** Seri giriş açıkken bu hücre AKTİF görünür (contract §10f: "zemin #EAF4F3, kenar 2 #0E7C73"). */
  active: boolean;
  onPress: (rect: Rect) => void;
}

const CELL_HEIGHT = 52;

/**
 * Göz ızgarasının son hücresi, "+ Genişlik" (Sipariş Akışı Tur 2d, contract
 * §10f) — seri girişi başlatır. Seri açıkken (`active`) tuş takımının
 * "üstünde durduğu" hücre gibi vurgulanır; kapanınca normal kesikli görünüme
 * döner.
 */
export function AddPaneCell({ width, active, onPress }: AddPaneCellProps) {
  const cellRef = useRef<View>(null);

  function handlePress() {
    cellRef.current?.measureInWindow((x, y, measuredWidth, measuredHeight) => {
      onPress({ x, y, width: measuredWidth, height: measuredHeight });
    });
  }

  return (
    <Pressable
      ref={cellRef}
      onPress={handlePress}
      accessibilityLabel="Genişlik Ekle"
      className={
        active
          ? 'items-center justify-center rounded-[10px] border-[2px] border-primary bg-primary-light'
          : 'items-center justify-center rounded-[10px] border-[1.5px] border-dashed border-add-border bg-add-bg'
      }
      style={{ width, height: CELL_HEIGHT }}
    >
      <AppText variant="body" className="font-sans-bold text-[15px] text-primary-dark">
        + Genişlik
      </AppText>
    </Pressable>
  );
}
