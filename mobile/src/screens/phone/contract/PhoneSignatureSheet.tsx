import { TextInput, View } from 'react-native';

import { signaturePadSubtitle, type ContractRole } from '@shared/domain/contract';
import { NATIONAL_ID_LENGTH } from '@shared/domain/nationalId';
import type { Signature } from '@shared/domain/signature';
import { AppText } from '../../../components/ui/AppText';
import { InkSurface } from '../../contract/components/InkSurface';
import { useSignaturePad } from '../../contract/components/useSignaturePad';
import { BottomSheet } from '../BottomSheet';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';

/** Telefonda alan tabletinkinden (1132/420) yüksek: parmakla imzaya yer açar; PDF oranı koruyarak sığdırır. */
const AREA_ASPECT = 1.8;

export const ROLE_TITLE: Record<ContractRole, string> = { seller: 'Satıcı İmzası', customer: 'Müşteri İmzası' };

interface PhoneSignatureSheetProps {
  /** İmzalanacak taraflar sırayla: iki imza birden ya da tek taraf. */
  roles: readonly ContractRole[];
  index: number;
  subtitle: Parameters<typeof signaturePadSubtitle>[0];
  /** Kayıtlı T.C. Kimlik No (yalnız müşteri adımında kullanılır). */
  nationalId: string;
  onClose: () => void;
  onConfirm: (signature: Signature, nationalId: string | null) => void;
}

/** Alttan açılan imza penceresi; iki imzada kapanmadan ikinci tarafa geçer. */
export function PhoneSignatureSheet(props: PhoneSignatureSheetProps) {
  const role = props.roles[props.index];
  const stepped = props.roles.length > 1;
  return (
    <BottomSheet title={ROLE_TITLE[role]} onClose={props.onClose} fixed>
      {stepped && <AppText variant="label">{`${props.index + 1}/${props.roles.length}`}</AppText>}
      {stepped && props.index > 0 && (
        <AppText className="rounded-xl bg-add-bg px-4 py-3 font-sans-bold text-[16px] text-primary">Telefonu müşteriye verin</AppText>
      )}
      {/* `key`: her adımda alan temiz gelir. */}
      <SignatureStep key={role} {...props} />
    </BottomSheet>
  );
}

function SignatureStep({ roles, index, subtitle, nationalId, onConfirm }: PhoneSignatureSheetProps) {
  const role = roles[index];
  const pad = useSignaturePad(role === 'customer' ? nationalId : undefined);

  function handleConfirm() {
    const result = pad.read();
    if (result !== null) onConfirm(result.signature, result.nationalId);
  }

  return (
    <>
      <AppText variant="subtitle">{signaturePadSubtitle(subtitle)}</AppText>
      {role === 'customer' && (
        <View className="gap-1">
          <PhoneTextField
            label="T.C. Kimlik No (isteğe bağlı)"
            value={pad.idText}
            onChangeText={pad.changeId}
            onFocus={pad.lockArea}
            onBlur={pad.unlockWithoutKeyboard}
            keyboardType="number-pad"
            maxLength={NATIONAL_ID_LENGTH}
          />
          {!pad.idValid && <AppText className="font-sans-semibold text-[13px] text-eksik-dark">11 hane olmalı</AppText>}
        </View>
      )}
      <View
        className="w-full overflow-hidden rounded-xl border-2 border-line bg-white"
        style={{ aspectRatio: AREA_ASPECT }}
        onLayout={pad.handleLayout}
        accessibilityLabel="İmza alanı"
      >
        {pad.area.width > 0 && <InkSurface ink={pad.ink} width={pad.area.width} height={pad.area.height} />}
        <View className="absolute h-px bg-line-softer" style={{ left: '5%', right: '5%', bottom: '18%' }} pointerEvents="none" />
        <AppText
          variant="body"
          className="absolute left-0 right-0 text-center font-sans-medium text-[13px] text-hint-muted"
          style={{ bottom: '5%' }}
          pointerEvents="none"
        >
          Parmağınızla imzalayın
        </AppText>
        {/* Dokunma katmanı en üstte: koordinat hep alanın köşesine göre. */}
        <View className="absolute inset-0" {...pad.panHandlers} />
      </View>
      <View className="flex-row gap-2.5">
        <PhoneButton label="Temizle" tone="outline" onPress={pad.clear} />
        <PhoneButton label={index < roles.length - 1 ? 'Devam' : 'Bitir'} onPress={handleConfirm} disabled={!pad.canConfirm} grow />
      </View>
    </>
  );
}
