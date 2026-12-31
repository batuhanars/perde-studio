
import type { PleatType, ProductVariant } from '@shared/domain/catalog';
import { AppAlert } from '../../store/alertStore';
import { MESSAGES } from '../../lib/messages';
import { withCatalogMessage } from '../../store/actionMessages';
import { useCatalogStore } from '../../store/catalogStore';

/** Pile ve perde türü kaldırma onayı (F7: arşiv). Tablet kartları ve telefon formları aynısını kullanır. */

function confirmRemove(title: string, name: string, remove: () => void) {
  AppAlert.alert(title, `${name} listeden kalkar. Önceki işlerde adı görünmeye devam eder.`, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Kaldır', style: 'destructive', onPress: remove },
  ]);
}

export function confirmRemovePleat(pleat: PleatType, onRemoved?: () => void) {
  confirmRemove('Pile türü kaldırılsın mı?', pleat.name, () => {
    withCatalogMessage('pleatTypes', MESSAGES.pleatDeleted, () => useCatalogStore.getState().archivePleatType(pleat.id));
    onRemoved?.();
  });
}

export function confirmRemoveVariant(variant: ProductVariant, onRemoved?: () => void) {
  confirmRemove('Tür kaldırılsın mı?', variant.name, () => {
    withCatalogMessage('productVariants', MESSAGES.variantDeleted, () => useCatalogStore.getState().archiveProductVariant(variant.id));
    onRemoved?.();
  });
}
