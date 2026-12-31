import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useAuthStore } from '../../../store/authStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { CurtainPicture } from './SetupPictures';

const QUESTIONS = [
  { icon: 'straighten', label: 'Pile katsayınız' },
  { icon: 'sell', label: 'Kumaş payınız' },
  { icon: 'inventory-2', label: 'En çok sattığınız bir ürün' },
] as const;

export function SetupWelcome() {
  const shopName = useCatalogStore((state) => state.settings.shopName);
  const companyName = useAuthStore((state) => state.status?.companyName ?? null);
  const name = shopName ?? companyName;
  return (
    <>
      <View className="-mx-4 -mt-4 bg-primary py-6">
        <CurtainPicture ratio={2.5} />
      </View>
      <AppText className="font-sans-bold text-[22px]">{name === null ? 'Hoş geldiniz' : `Hoş geldiniz, ${name}`}</AppText>
      <AppText variant="subtitle">Ölçüyü siz girin, kumaş miktarını ve tutarı uygulama hesaplasın. Bunun için üç kısa sorumuz var.</AppText>
      {QUESTIONS.map((question) => (
        <View key={question.label} className="flex-row items-center gap-3 py-1">
          <MaterialIcons name={question.icon} size={22} className="text-primary" />
          <AppText className="font-sans-semibold text-[16px]">{question.label}</AppText>
        </View>
      ))}
    </>
  );
}
