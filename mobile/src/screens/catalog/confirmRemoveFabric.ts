
import { fabricLabel, type Fabric } from '@shared/domain/catalog';
import { AppAlert } from '../../store/alertStore';
import { MESSAGES } from '../../lib/messages';
import { withCatalogMessage } from '../../store/actionMessages';
import { useCatalogStore } from '../../store/catalogStore';

/**
 * "Kataloğdan kaldır" onayı + arşiv (F7: silme değil). Satırdaki ⋮ menüsü
 * çağırır (kaldırmanın tek yolu). `onRemoved` onaylanıp arşivlenince çalışır.
 */
export function confirmRemoveFabric(fabric: Fabric, onRemoved?: () => void) {
  AppAlert.alert(
    'Kayıt katalogdan kaldırılsın mı?',
    `${fabricLabel(fabric)} katalogdan kalkar. Önceki işlerde adı görünmeye devam eder.`,
    [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Kaldır',
        style: 'destructive',
        onPress: () => {
          withCatalogMessage('fabrics', MESSAGES.productRemoved, () => useCatalogStore.getState().archiveFabric(fabric.id));
          onRemoved?.();
        },
      },
    ]
  );
}
