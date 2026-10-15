import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import type { Signature } from '../../../domain/signature';
import { SignatureDrawing } from './SignatureDrawing';

interface SignatureBoxProps {
  signature: Signature | null;
  /** Kutunun altındaki etiket (`signatureLabel`). */
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
}

/**
 * Belgenin altındaki imza kutusu (S-e): boşken kesikli zemin + "İmzalamak için
 * dokun", imzalıyken imza çizimi (düz çizgi kutusu). Dokununca imza modalı açılır.
 */
export function SignatureBox({ signature, label, accessibilityLabel, onPress }: SignatureBoxProps) {
  return (
    <View className="flex-1 gap-[5px]">
      <Pressable
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
        className={
          signature === null
            ? 'items-center justify-center rounded-lg border-2 border-dashed border-add-border bg-add-bg p-1.5'
            : 'items-stretch justify-center rounded-lg border-2 border-line bg-white p-1.5'
        }
        style={{ aspectRatio: 3.4 }}
      >
        {signature === null ? (
          <AppText variant="body" className="font-sans-bold text-[13px] text-primary-dark">
            İmzalamak için dokun
          </AppText>
        ) : (
          <SignatureDrawing signature={signature} />
        )}
      </Pressable>
      <AppText variant="body" className="font-sans-semibold text-[11.5px] text-text-muted">
        {label}
      </AppText>
    </View>
  );
}
