import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { DOKUNMA } from '../../../theme/layout';
import type { Oda } from '../../../domain/types';

interface OdaSatiriProps {
  oda: Oda;
  secili: boolean;
  onSec: (id: string) => void;
  onSil: (id: string) => void;
}

/** Tek oda satırı — kaydırılabilir oda listesindeki bir öğe. Seçiliyse görsel olarak belli. */
export function OdaSatiri({ oda, secili, onSec, onSil }: OdaSatiriProps) {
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
        onPress={() => onSil(oda.id)}
        hitSlop={10}
        className="items-center justify-center rounded-full px-2 py-1"
      >
        <View>
          <AppText varyant="etiket" className="normal-case text-text-muted">
            Sil
          </AppText>
        </View>
      </Pressable>
    </Pressable>
  );
}
