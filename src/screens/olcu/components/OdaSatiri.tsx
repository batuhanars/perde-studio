import { MaterialIcons } from '@expo/vector-icons';
import { cssInterop } from 'nativewind';
import { Alert, Pressable } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { DOKUNMA } from '../../../theme/layout';
import type { Oda } from '../../../domain/types';

/**
 * `MaterialIcons` NativeWind'in kendiliğinden yamadığı çekirdek olmayan bir
 * component; `cssInterop` burada `className`i `style`e çevirip oradaki
 * `color`u ikonun beklediği `color` prop'una aktarıyor — böylece ikon rengi
 * de `tailwind.config.js` token'ından gelebiliyor, hex yazılmıyor (contract
 * §4b).
 */
cssInterop(MaterialIcons, {
  className: { target: 'style', nativeStyleToProp: { color: true } },
});

interface OdaSatiriProps {
  oda: Oda;
  secili: boolean;
  onSec: (id: string) => void;
  onSil: (id: string) => void;
  /**
   * "Adı Değiştir" seçildiğinde çağrılır. `OdaSatiri` yeniden adlandırma
   * arayüzünü kendisi açmaz — bu odayı seçip tuval başlığını (`OdaBasligi`)
   * düzenleme moduna alma işini `OlcuScreen` yapar (contract §7b-2: aynı iş
   * iki ayrı yerde iki ayrı kodla yazılmaz, mevcut mekanizma kullanılır).
   */
  onAdiDegistir: (id: string) => void;
}

/**
 * Tek oda satırı — kaydırılabilir oda listesindeki bir öğe. Seçiliyse görsel
 * olarak belli.
 *
 * Sağdaki kalem ikonu (contract §7b-2, sahibi kararı 2026-09-10): sık ve
 * zararsız iş (isim düzeltme) ile nadir ve yıkıcı iş (silme) artık aynı
 * dokunuşta değil. Kalem tek dokunuşla siLMEZ — üç seçenekli bir `Alert`
 * açar; silme ikinci bir onay ister ve onay metni neyin gideceğini söyler.
 * Özel bir menü component'i yazılmadı, RN'in kendi `Alert`'i kullanıldı.
 *
 * İkon `@expo/vector-icons`'ın `MaterialIcons` ailesinden (contract §4b) —
 * Unicode karakter (`✎`) kullanılmıyor, çünkü ağırlığı/dolgusu cihazdan
 * cihaza değişiyor ve sahibi içi dolu bir kalem istedi.
 */
export function OdaSatiri({ oda, secili, onSec, onSil, onAdiDegistir }: OdaSatiriProps) {
  function kaleneDokunuldu() {
    Alert.alert(oda.kod, 'İsmini değiştirebilir ya da bu odayı silebilirsiniz.', [
      { text: 'Adı Değiştir', onPress: () => onAdiDegistir(oda.id) },
      { text: 'Odayı Sil', style: 'destructive', onPress: silmeyiOnayla },
      { text: 'Vazgeç', style: 'cancel' },
    ]);
  }

  function silmeyiOnayla() {
    Alert.alert(
      'Oda silinsin mi?',
      `"${oda.kod}" odası ve içindeki tüm pencereler, ölçüler kalıcı olarak silinecek.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Odayı Sil', style: 'destructive', onPress: () => onSil(oda.id) },
      ]
    );
  }

  return (
    <Pressable
      onPress={() => onSec(oda.id)}
      className={
        secili
          ? 'flex-row items-center justify-between border-l-4 border-primary bg-primary-light px-3'
          : 'flex-row items-center justify-between border-l-4 border-transparent px-3'
      }
      style={{ minHeight: DOKUNMA.satirMin, maxHeight: DOKUNMA.satirMax }}
    >
      <AppText varyant="govde" className={secili ? 'font-sans-semibold text-primary-dark' : undefined}>
        {oda.kod}
      </AppText>

      <Pressable
        onPress={kaleneDokunuldu}
        className="items-center justify-center rounded-full"
        style={{ minWidth: DOKUNMA.satirMin, minHeight: DOKUNMA.satirMin }}
      >
        {/* `size` ikonun görsel glif boyutu — dokunma hedefi yukarıdaki
            Pressable'ın minWidth/minHeight'i ile ayrı garanti ediliyor
            (contract §4b: ikon boyutu ile dokunma hedefi karıştırılmaz). */}
        <MaterialIcons name="edit" size={18} className="text-text-muted" />
      </Pressable>
    </Pressable>
  );
}
