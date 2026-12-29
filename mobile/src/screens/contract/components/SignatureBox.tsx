import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import type { Signature } from '@shared/domain/signature';
import { SignatureDrawing } from './SignatureDrawing';

interface SignatureBoxProps {
  signature: Signature | null;
  /** Kutunun altındaki etiket (`signatureLabel`). */
  label: string;
  accessibilityLabel: string;
  /** Verilmezse kutu dokunulmaz ve boşken davet yazmaz. */
  onPress?: () => void;
  /** Alt alta dizilişte genişliği kendisi alır. */
  stacked?: boolean;
}

/**
 * Belgenin altındaki imza kutusu (S-e): boşken kesikli zemin + "İmzalamak için
 * dokun", imzalıyken imza çizimi (düz çizgi kutusu). Dokununca imza modalı açılır.
 */
export function SignatureBox({ signature, label, accessibilityLabel, onPress, stacked = false }: SignatureBoxProps) {
  return (
    <View className={`${stacked ? '' : 'flex-1'} gap-[5px]`}>
      <Pressable
        // Android kesikli çerçeveyi düz çizgiye yerinde çevirmiyor; imzalanınca kutu yeniden kurulur.
        key={signature === null ? 'empty' : 'signed'}
        onPress={onPress}
        disabled={onPress === undefined}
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
            {onPress === undefined ? 'İmza yok' : 'İmzalamak için dokun'}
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
