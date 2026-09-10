import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { SABLONLAR } from '../../../domain/sablon';
import type { SablonTipi } from '../../../domain/types';
import { clampGenislik, DOKUNMA, YERLESIM } from '../../../theme/layout';
import { SablonKarti } from './SablonKarti';

interface SablonSeciciProps {
  visible: boolean;
  onKapat: () => void;
  /** Bir karta dokunulduğunda çağrılır. Seçici bunun ardından `onKapat` ile kapatılır. */
  onSec: (tip: SablonTipi) => void;
}

/**
 * Şablon seçici (F0-2, contract §7d). Ölçüler tasarımdan çıkarıldı
 * (`Perde Olcu Ekrani.dc.html` satır 471-495), göz kararı yok.
 *
 * Tasarımdan bilinçli sapma: karta dokunmak **tek adımda** pencereyi
 * oluşturur ve seçiciyi kapatır — tasarımdaki ayrı "Tuvale Ekle" butonu
 * yazılmadı (gerekçe contract §7d: seçim zaten sonradan değiştirilebilir,
 * onay adımı hiçbir şeyi korumuyor).
 */
export function SablonSecici({ visible, onKapat, onSec }: SablonSeciciProps) {
  const { width: ekranGenisligi } = useWindowDimensions();
  const seciciGenisligi = clampGenislik(ekranGenisligi, YERLESIM.sablonSecici);

  function kartaDokunuldu(tip: SablonTipi) {
    onSec(tip);
    onKapat();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onKapat}>
      <View className="flex-1 items-center justify-center bg-black/40">
        <View
          className="overflow-hidden rounded-[18px] bg-surface-raised"
          style={{ width: seciciGenisligi, maxHeight: '85%' }}
        >
          <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
            <AppText varyant="baslik">Pencere Ekle · Şablon Seç</AppText>
            <Pressable
              onPress={onKapat}
              className="items-center justify-center rounded-xl border border-line"
              style={{ width: DOKUNMA.kapatmaDugmesi, height: DOKUNMA.kapatmaDugmesi }}
            >
              <MaterialIcons name="close" size={22} className="text-text-secondary" />
            </Pressable>
          </View>

          <ScrollView>
            <View className="flex-row flex-wrap gap-3.5 px-6 pb-2.5 pt-[22px]">
              {SABLONLAR.map((tanim) => (
                <SablonKarti key={tanim.tip} tanim={tanim} onSec={kartaDokunuldu} />
              ))}
            </View>
          </ScrollView>

          <View className="items-center border-t border-line p-3">
            <AppText varyant="altBaslik" className="text-[13.5px] text-text-label">
              Şablonu sonra değiştirebilirsin.
            </AppText>
          </View>
        </View>
      </View>
    </Modal>
  );
}
