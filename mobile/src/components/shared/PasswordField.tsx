import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';

import { TOUCH } from '../../theme/layout';
import { MaterialIcons } from '../ui/Icon';
import { passwordToggleState } from './passwordToggle';

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';
/** Göz düğmesinin genişliği: alan yüksekliğiyle aynı (kare dokunma alanı); metin bu kadar içeriden biter. */
const TOGGLE_SIZE = TOUCH.fieldHeight;

type PasswordFieldProps = Omit<TextInputProps, 'secureTextEntry'>;

/**
 * Parola kutusu: göz düğmesiyle göster/gizle. Varsayılan gizli, durum kutuya özel.
 * Düğme odağı çalmaz (klavye açık kalır); diğer tüm TextInput prop'ları (zincir, autoComplete vb.) aynen geçer.
 */
export function PasswordField(props: PasswordFieldProps) {
  const [revealed, setRevealed] = useState(false);
  const toggle = passwordToggleState(revealed);

  return (
    <View>
      <TextInput
        allowFontScaling={false}
        autoCapitalize="none"
        autoCorrect={false}
        {...props}
        secureTextEntry={toggle.secureTextEntry}
        className={FIELD_CLASS}
        style={[{ height: TOUCH.fieldHeight, paddingRight: TOGGLE_SIZE }, props.style]}
      />
      <Pressable
        onPress={() => setRevealed((value) => !value)}
        accessibilityRole="button"
        accessibilityLabel={toggle.label}
        focusable={false}
        hitSlop={4}
        className="absolute bottom-0 right-0 top-0 items-center justify-center"
        style={{ width: TOGGLE_SIZE }}
      >
        <MaterialIcons name={toggle.icon} size={22} className="text-text-secondary" />
      </Pressable>
    </View>
  );
}
