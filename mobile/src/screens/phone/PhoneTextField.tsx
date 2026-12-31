import type { Ref } from 'react';
import { TextInput, type TextInputProps, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { TOUCH } from '../../theme/layout';

export function PhoneTextField({ label, ...input }: TextInputProps & { label: string; ref?: Ref<TextInput> }) {
  return (
    <View className="gap-1.5">
      <AppText variant="label">{label}</AppText>
      <TextInput
        allowFontScaling={false}
        accessibilityLabel={label}
        className="rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text"
        style={{ height: TOUCH.fieldHeight }}
        {...input}
      />
    </View>
  );
}
