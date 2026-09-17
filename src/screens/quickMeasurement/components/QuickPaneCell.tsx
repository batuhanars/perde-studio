import { useRef } from 'react';
import { Pressable, View } from 'react-native';

import type { Rect } from '../../../components/shared/keypadPosition';
import { AppText } from '../../../components/ui/AppText';
import { formatMeasurement } from '../../../domain/measurement';
import type { QuickPane } from '../../../domain/order';

interface QuickPaneCellProps {
  pane: QuickPane;
  width: number;
  /** Dokununca — tuş takımını bu gözün üstünde açar (contract §10f/2). */
  onPress: (rect: Rect) => void;
  /** Uzun basınca — "Gözü Sil" menüsünü açar (contract §10f/4). */
  onLongPress: (rect: Rect) => void;
}

/** Hücre yüksekliği (contract §10f: "hücre yüksekliği 52"). */
const CELL_HEIGHT = 52;

/**
 * Var olan bir gözün ızgara hücresi (Sipariş Akışı Tur 2d, contract §10f).
 * `null` genişlik "eksik ölçü" tonunda `?` basar (F0-6 ile aynı kural) —
 * hücre zemini/kenarı NORMAL kalır, yalnız değerin rengi değişir (contract:
 * "detaylı ekranın eksik ölçü tonunda").
 */
export function QuickPaneCell({ pane, width, onPress, onLongPress }: QuickPaneCellProps) {
  const cellRef = useRef<View>(null);

  function measureAnd(handler: (rect: Rect) => void) {
    cellRef.current?.measureInWindow((x, y, measuredWidth, measuredHeight) => {
      handler({ x, y, width: measuredWidth, height: measuredHeight });
    });
  }

  return (
    <Pressable
      ref={cellRef}
      onPress={() => measureAnd(onPress)}
      onLongPress={() => measureAnd(onLongPress)}
      accessibilityLabel={`Göz ${pane.sortIndex + 1}`}
      className="items-center justify-center rounded-[10px] border-[1.5px] border-line-strong bg-surface"
      style={{ width, height: CELL_HEIGHT }}
    >
      <AppText
        variant="measurement"
        className={pane.width === null ? 'font-num-semibold text-2xl text-eksik-text' : 'font-num-semibold text-2xl text-text'}
      >
        {formatMeasurement(pane.width)}
      </AppText>
    </Pressable>
  );
}
