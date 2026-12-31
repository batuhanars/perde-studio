import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useCatalogStore } from '../../../store/catalogStore';
import { TOUCH } from '../../../theme/layout';
import { PhoneButton } from '../../phone/PhoneButton';
import type { StartCardState } from '@shared/domain/setupState';

interface SetupStartCardProps {
  card: StartCardState;
  onClose: () => void;
  onNewCustomer: () => void;
}

/** Tablette "Başlangıç" kartı: ilk üç iş yan yana; üçü bitince kapatılır. */
export function SetupStartCard({ card, onClose, onNewCustomer }: SetupStartCardProps) {
  const router = useRouter();
  const hasPleat = useCatalogStore((state) => state.pleatTypes.some((pleat) => pleat.archivedAt === null));
  if (card.allDone) {
    return (
      <View className="mx-6 mt-4 flex-row items-center gap-4 rounded-[14px] border border-line bg-white px-5 py-3">
        <View className="flex-1">
          <AppText className="font-sans-bold text-[18px]">Kurulum tamam</AppText>
          <AppText variant="subtitle">Pile ve payı Ayarlar’dan, ürünleri Katalog’dan değiştirebilirsiniz.</AppText>
        </View>
        <PhoneButton label="Kapat" tone="outline" onPress={onClose} />
      </View>
    );
  }
  // Menü bölümleri arasında yığın birikmez (sol menüyle aynı): `replace`.
  const boxes = [
    {
      done: card.priceDone,
      label: 'Pile ve kumaş payı',
      sub: 'Kumaş miktarı kendiliğinden çıkar',
      // Ayarlar eksik olan sekmede açılır.
      onPress: () => router.replace(hasPleat ? '/settings?tab=allowance' : '/settings?tab=pleat'),
    },
    { done: card.catalogDone, label: 'Kataloğa ilk ürün', sub: 'Fiyat her seferinde yazılmaz', onPress: () => router.replace('/catalog') },
    { done: card.jobDone, label: 'İlk müşteri ve ölçü', sub: 'Müşteriyi ve pencereyi girin', onPress: onNewCustomer },
  ];
  return (
    <View className="mx-6 mt-4 gap-3 rounded-[14px] border border-line bg-white px-5 py-4">
      <AppText className="font-sans-bold text-[18px]">{`Başlangıç: ${card.doneCount} / 3`}</AppText>
      <View className="flex-row gap-3">
        {boxes.map((box) => (
          <Pressable
            key={box.label}
            onPress={box.onPress}
            accessibilityRole="button"
            accessibilityLabel={box.label}
            accessibilityState={{ checked: box.done }}
            className={`flex-1 flex-row items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-3 ${box.done ? 'border-ready-border bg-ready-bg' : 'border-line-strong bg-white'}`}
            style={{ minHeight: TOUCH.productType }}
          >
            <View className={`h-7 w-7 items-center justify-center rounded-full border-[1.5px] ${box.done ? 'border-ready-border bg-ready-border' : 'border-line-strong bg-white'}`}>
              {box.done && <MaterialIcons name="check" size={18} className="text-white" />}
            </View>
            <View className="flex-1">
              <AppText className="font-sans-bold text-[15px]">{box.label}</AppText>
              <AppText variant="subtitle">{box.done ? 'Tamam' : box.sub}</AppText>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
