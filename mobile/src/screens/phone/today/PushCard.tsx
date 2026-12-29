import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { AUTH_ENABLED } from '../../../remote/config';
import { usePushStore } from '../../../store/pushStore';
import { PUSH_TEXT } from '../../notifications/pushTexts';
import { PhoneButton } from '../PhoneButton';

/** Bir kez görünen davet: izin ancak "Bildirimleri Aç" denince istenir. */
export function PushCard() {
  const choice = usePushStore((state) => state.choice);
  if (!AUTH_ENABLED || choice !== null) return null;
  return (
    <View className="gap-3 rounded-[14px] border border-primary-border bg-primary-light p-4">
      <View className="gap-1">
        <AppText className="font-sans-bold text-[16px]">{PUSH_TEXT.cardTitle}</AppText>
        <AppText variant="subtitle">{PUSH_TEXT.cardBody}</AppText>
      </View>
      <View className="flex-row gap-2">
        <PhoneButton label={PUSH_TEXT.later} tone="outline" grow onPress={() => void usePushStore.getState().dismiss()} />
        <PhoneButton label={PUSH_TEXT.enable} grow onPress={() => void usePushStore.getState().enable()} />
      </View>
    </View>
  );
}
