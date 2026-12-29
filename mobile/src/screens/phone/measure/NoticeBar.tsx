import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { TOUCH } from '../../../theme/layout';

interface NoticeBarProps {
  message: string;
  onUndo: (() => void) | null;
  /** Şerit ekranın dibindeyse sistem çubuğunun payı; altında tuş takımı varsa 0. */
  bottomInset: number;
}

/** İşlem bildirimi; son adım geri alınabiliyorsa "Geri Al". */
export function NoticeBar({ message, onUndo, bottomInset }: NoticeBarProps) {
  return (
    <View
      className="flex-row items-center gap-3 bg-primary-dark px-4"
      style={{ minHeight: TOUCH.buttonMin + bottomInset, paddingBottom: bottomInset }}
      accessibilityLiveRegion="polite"
    >
      <AppText className="flex-1 font-sans-semibold text-[15px] text-white">{message}</AppText>
      {onUndo !== null && (
        <Pressable onPress={onUndo} accessibilityRole="button" className="justify-center px-2" style={{ minHeight: TOUCH.rowMin }}>
          <AppText className="font-sans-bold text-[16px] text-white">Geri Al</AppText>
        </Pressable>
      )}
    </View>
  );
}
