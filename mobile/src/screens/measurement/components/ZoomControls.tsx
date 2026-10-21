import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../../components/ui/AppText';
import { withBottomInset } from '../../../theme/layout';

/** Hücre ölçüsü (tasarım satır 346: `width:52px;height:52px`). */
const CELL_SIZE = 52;
/** Kutunun tuvalin sağ alt köşesine uzaklığı (tasarım satır 345: `right:20px;bottom:20px`). */
const EDGE_OFFSET = 20;

interface ZoomControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
}

/**
 * Zoom denetimleri (contract §7k).
 *
 * Tasarımdan birebir (`Perde Olcu Ekrani.dc.html` satır 345-349): sağ altta,
 * dikey, beyaz zemin, `line-strong` kenar, köşe 12, hücreler arasında
 * `1px` ayraç. Üç hücre: `+` · `−` · `SIĞDIR`.
 *
 * Tasarımda bu kutu **dekoratifti** (hiçbir `onClick` yok) ve contract §8
 * "Faz 0'da yapılmayacak" diyordu; sahibi 2026-09-11'de açtı ve iki parmakla
 * zoom + tek parmakla kaydırmayı da istedi. Davranış `useCanvasViewport`ta.
 *
 * Hücre 52dp — F0-10'un 44dp alt sınırının üstünde, `hitSlop` gerekmiyor.
 *
 * **Alt mesafe cihazın güvenli alanını hesaba katar** (contract §12a: kutu
 * tuvalin sağ altında, "SIĞDIR" hücresinin 22 px'inin 12'si sistem gezinme
 * çubuğunun altında kalıyor ve dokunuş kısmen sisteme gidiyordu — çubuk
 * kalıcı, `edgeToEdgeEnabled` yüzünden uygulama altına kadar uzanıyor). Kök
 * neden ve tek düzeltme `theme/layout.ts`teki `withBottomInset` — tuvalin
 * KENDİ zemini hâlâ dibe uzanıyor (`CanvasContent`'in kapsayıcısı
 * değişmedi), yalnız bu YÜZEN kutu inset kadar yukarı kayıyor.
 */
export function ZoomControls({ onZoomIn, onZoomOut, onFit }: ZoomControlsProps) {
  const insetBottom = useSafeAreaInsets().bottom;

  return (
    <View
      className="absolute overflow-hidden rounded-xl border border-line-strong bg-white"
      style={{ right: EDGE_OFFSET, bottom: withBottomInset(EDGE_OFFSET, insetBottom) }}
    >
      <Cell onPress={onZoomIn} label="Yakınlaştır" divider>
        <AppText variant="body" className="text-[26px] font-sans-semibold text-text-secondary">
          +
        </AppText>
      </Cell>
      <Cell onPress={onZoomOut} label="Uzaklaştır" divider>
        <AppText variant="body" className="text-[26px] font-sans-semibold text-text-secondary">
          −
        </AppText>
      </Cell>
      <Cell onPress={onFit} label="Sığdır">
        <AppText variant="body" className="text-[12px] font-sans-bold tracking-[0.03em] text-text-secondary">
          SIĞDIR
        </AppText>
      </Cell>
    </View>
  );
}

function Cell({
  onPress,
  label,
  divider = false,
  children,
}: {
  onPress: () => void;
  label: string;
  divider?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      className={
        divider
          ? 'items-center justify-center border-b border-line-soft'
          : 'items-center justify-center'
      }
      style={{ width: CELL_SIZE, height: CELL_SIZE }}
    >
      {children}
    </Pressable>
  );
}
