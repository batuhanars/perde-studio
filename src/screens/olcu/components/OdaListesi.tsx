import { ScrollView, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { useOlcuStore } from '../../../store/olcuStore';
import { OdaEkle } from './OdaEkle';
import { OdaSatiri } from './OdaSatiri';

interface OdaListesiProps {
  /**
   * "Oda Ekle" tıklandığında çağrılır. Store'un `odaEkle()`'sini kendisi
   * çağırmaz — dönen id'yi orta bölgedeki başlığın (`OdaBasligi`) odaklanması
   * için `OlcuScreen` kullanır; bu yüzden bağlantıyı `OlcuScreen` kurar,
   * `OdaListesi` `OdaBasligi`'yı tanımaz.
   */
  onOdaEkle: () => void;
  /**
   * Bir odanın "Adı Değiştir" seçeneği seçildiğinde çağrılır (contract
   * §7b-2). Aynı sebeple `OlcuScreen`'den geliyor: odayı seçip tuval
   * başlığını odaklama işi orada, tek yerde yapılıyor.
   */
  onAdiDegistir: (id: string) => void;
}

/**
 * Sol oda listesi (F0-1). Kaydırılabilir — 10 odalı bir ev senaryosu gerçek
 * (görüşme notu), sabit yükseklikli liste değil.
 */
export function OdaListesi({ onOdaEkle, onAdiDegistir }: OdaListesiProps) {
  const odalar = useOlcuStore((state) => state.odalar);
  const seciliOdaId = useOlcuStore((state) => state.seciliOdaId);
  const odaSil = useOlcuStore((state) => state.odaSil);
  const odaSec = useOlcuStore((state) => state.odaSec);

  return (
    <View className="h-full border-r border-line bg-surface">
      <View className="border-b border-line px-3 py-3">
        <AppText varyant="baslik">Odalar · {odalar.length}</AppText>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="py-1">
        {odalar.length === 0 ? (
          <View className="px-3 py-4">
            <AppText varyant="altBaslik">Henüz oda eklenmedi.</AppText>
          </View>
        ) : (
          odalar.map((oda) => (
            <OdaSatiri
              key={oda.id}
              oda={oda}
              secili={oda.id === seciliOdaId}
              onSec={odaSec}
              onSil={odaSil}
              onAdiDegistir={onAdiDegistir}
            />
          ))
        )}
      </ScrollView>

      <OdaEkle onEkle={onOdaEkle} />
    </View>
  );
}
