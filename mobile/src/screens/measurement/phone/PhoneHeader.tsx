import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';

/** Üst satır: solda ad + alt satır (geri ve "Özet" T1/T2'de gelir). */
export function PhoneHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View className="justify-center border-b border-line px-4 py-2">
      <AppText variant="title" numberOfLines={1} className="text-[20px]">
        {title}
      </AppText>
      <AppText variant="subtitle" numberOfLines={1} className="text-[14px] text-text-muted">
        {subtitle}
      </AppText>
    </View>
  );
}
