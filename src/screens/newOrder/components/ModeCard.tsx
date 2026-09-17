import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import type { OrderMode } from '../../../domain/order';
import { ModeVisual } from './ModeVisual';

const TITLES: Record<OrderMode, string> = {
  detailed: 'Detaylı Ölçü',
  quick: 'Hızlı Ölçü',
};

const DESCRIPTIONS: Record<OrderMode, string> = {
  detailed:
    'Oda oda gez, her pencerenin çizimini ve ölçüsünü al. Perde, kumaş ve işaretler pencereye bağlanır.',
  quick: 'Çok gözlü işler için çizimsiz liste. Ortak yükseklik bir kez, genişlikler alt alta.',
};

interface ModeCardProps {
  mode: OrderMode;
  width: number;
  onPress: () => void;
}

/**
 * Mod seçimi kartı (Sipariş Akışı Tur 2c, contract §10e). Kartın TAMAMI tek
 * dokunma hedefi — tasarımdaki "önce seç, sonra başla" iki adımı ve
 * seçili/seçilmemiş görsel ayrımı yok (contract: "sahada bir dokunuş fazlası,
 * karşılığında bir şey vermiyor"). Çift dokunmanın tek sipariş oluşturmasını
 * garanti etmek çağıranın işi (`NewOrderScreen`), bu component yalnız
 * `onPress`i iletir.
 */
export function ModeCard({ mode, width, onPress }: ModeCardProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={TITLES[mode]}
      className="gap-2.5 rounded-[18px] border-[1.5px] border-line-soft bg-white p-[18px]"
      style={{ width }}
    >
      <ModeVisual mode={mode} />

      <AppText variant="body" className="font-sans-bold text-2xl text-text" style={{ letterSpacing: -0.24 }}>
        {TITLES[mode]}
      </AppText>

      <AppText variant="body" className="font-sans-medium text-[16.5px] leading-[1.35] text-text-muted">
        {DESCRIPTIONS[mode]}
      </AppText>

      <View
        className="mt-1.5 items-center justify-center rounded-xl bg-primary"
        style={{
          height: 54,
          shadowColor: '#0B5D56',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 1,
          shadowRadius: 0,
          elevation: 2,
        }}
      >
        <AppText variant="body" className="font-sans-bold text-[17px] text-white">
          Bu mod ile başla
        </AppText>
      </View>
    </Pressable>
  );
}
