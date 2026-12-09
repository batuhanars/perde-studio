import { Alert } from 'react-native';

import { fabricLabel, type Fabric } from '@shared/domain/catalog';
import { useCatalogStore } from '../../store/catalogStore';

/**
 * "Kataloğdan kaldır" onayı + arşiv (F7: silme değil). Satırdaki ⋮ menüsü
 * çağırır (kaldırmanın tek yolu). `onRemoved` onaylanıp arşivlenince çalışır.
 */
export function confirmRemoveFabric(fabric: Fabric, onRemoved?: () => void) {
  Alert.alert(
    'Kayıt katalogdan kaldırılsın mı?',
    `${fabricLabel(fabric)} katalogdan kalkar. Önceki siparişlerde adı görünmeye devam eder.`,
    [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Kaldır',
        style: 'destructive',
        onPress: () => {
          useCatalogStore.getState().archiveFabric(fabric.id);
          onRemoved?.();
        },
      },
    ]
  );
}
