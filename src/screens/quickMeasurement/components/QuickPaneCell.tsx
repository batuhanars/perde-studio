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

/** `eksik.text` (tailwind.config.js) — `chipColors.ts`teki kalıbın aynısı: inline stile ihtiyaç duyan yerde token'ın birebir kopyası. */
const MISSING_TONE = '#C97708';
/** `text` DEFAULT (tailwind.config.js). */
const NORMAL_TONE = '#14201F';

/**
 * Var olan bir gözün ızgara hücresi (Sipariş Akışı Tur 2d, contract §10f).
 * `null` genişlik "eksik ölçü" tonunda `?` basar (F0-6 ile aynı kural) —
 * hücre zemini/kenarı NORMAL kalır, yalnız değerin rengi değişir (contract:
 * "detaylı ekranın eksik ölçü tonunda").
 *
 * **Renk `className` yerine inline `style` ile verilir (Tur 2d-d, contract
 * §10l/4, PM cihazda ölçtü: `?` koyu basıyordu, kehribar değil).** Kök neden:
 * `AppText variant="measurement"` varsayılan olarak `text-text`i (koyu)
 * TAŞIYOR; çağıranın verdiği boyut sınıfı (`text-2xl`) yalnız BOYUT
 * çakışmasını çözüyor (`mergeTextClassName`, G10g-4), varyantın kendi RENK
 * sınıfı elenmiyor — iki renk sınıfı (`text-text` ve `text-eksik-text`) aynı
 * anda yazılıyor ve hangisinin kazandığı güvenilir değil (G10g-4'ün SIZE için
 * bulduğu "iki rakip sınıf aynı anda yazılmasın" dersinin RENK karşılığı).
 * `NumericKeypad`teki gölge/perde renklerinin AYNI gerekçeyle inline'a
 * taşınması gibi (bkz. o dosyanın JSDoc'u), burada da tek güvenilir yol.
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
        className="font-num-semibold text-2xl"
        style={{ color: pane.width === null ? MISSING_TONE : NORMAL_TONE }}
      >
        {formatMeasurement(pane.width)}
      </AppText>
    </Pressable>
  );
}
