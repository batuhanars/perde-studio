import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';
import type { StartCardState } from '@shared/domain/setupState';
import { PhoneButton } from '../PhoneButton';

/** "Başlangıç" kartı: ilk üç iş; biten satır soluklaşır, üçü bitince kapatılır. */
export function StartCard({ card, onClose }: { card: StartCardState; onClose: () => void }) {
  const router = useRouter();
  if (card.allDone) {
    return (
      <View className="gap-3 rounded-[14px] border border-primary-border bg-white p-4">
        <View className="gap-1">
          <AppText className="font-sans-bold text-[16px]">Kurulum tamam</AppText>
          <AppText variant="subtitle">Katalog, pile ve kumaş payı sağ üstteki dişlide, Ayarlar&apos;da.</AppText>
        </View>
        <PhoneButton label="Kapat" tone="outline" onPress={onClose} />
      </View>
    );
  }
  const rows = [
    { done: card.priceDone, label: 'Pile ve kumaş payı', sub: 'Kumaş miktarı kendiliğinden çıkar', href: '/settings/price' },
    { done: card.catalogDone, label: 'Kataloğa ilk ürün', sub: 'Fiyat her seferinde yeniden yazılmaz', href: '/catalog' },
    { done: card.jobDone, label: 'İlk iş ve ölçü', sub: 'Müşteriyi ve pencereyi girin', href: '/jobs/new' },
  ] as const;
  return (
    <View className="rounded-[14px] border border-primary-border bg-white px-4 py-2">
      <AppText className="py-2 font-sans-bold text-[16px]">{`Başlangıç: ${card.doneCount} / 3`}</AppText>
      {rows.map((row) => (
        <Pressable
          key={row.href}
          onPress={() => router.push(row.href as never)}
          accessibilityRole="button"
          accessibilityLabel={row.label}
          accessibilityState={{ checked: row.done }}
          className="flex-row items-center gap-3 border-t border-line py-2"
          style={{ minHeight: TOUCH.buttonMin }}
        >
          <View className={`h-7 w-7 items-center justify-center rounded-full border-[1.5px] ${row.done ? 'border-ready-border bg-ready-bg' : 'border-line-strong bg-white'}`}>
            {row.done && <MaterialIcons name="check" size={18} className="text-ready-text" />}
          </View>
          <View className="flex-1">
            <AppText className={`font-sans-semibold text-[15px] ${row.done ? 'text-text-muted' : ''}`}>{row.label}</AppText>
            {!row.done && <AppText variant="subtitle">{row.sub}</AppText>}
          </View>
          <MaterialIcons name="chevron-right" size={22} className="text-text-muted" />
        </Pressable>
      ))}
    </View>
  );
}
