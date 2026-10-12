import { Alert } from 'react-native';

import { fabricLabel, type Fabric } from '../../domain/catalog';
import { useCatalogStore } from '../../store/catalogStore';

/**
 * "Kataloğdan kaldır" onayı + arşiv (F7: silme değil). Form ve ⋮ menüsü AYNI
 * fonksiyonu çağırır (Katalog Menü contract §2: kopya `Alert` yok).
 * `onRemoved` onaylanıp arşivlenince çalışır (form kendini kapatır).
 */
export function confirmRemoveFabric(fabric: Fabric, onRemoved?: () => void) {
  Alert.alert(
    'Kumaş kataloğdan kaldırılsın mı?',
    `${fabricLabel(fabric)} kataloğdan kalkar. Önceki siparişlerde adı görünmeye devam eder.`,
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
