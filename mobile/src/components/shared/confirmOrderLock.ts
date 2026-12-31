
import { hasAnySignature } from '@shared/domain/contract';
import { formatOrderNumber, isOrderCompleted, type CompletionKind, type Order } from '@shared/domain/order';
import { orderWarningText } from '@shared/domain/orderSummary';
import { AppAlert } from '../../store/alertStore';
import { ORDER_MESSAGES } from '../../lib/messages';
import { withOrderMessage } from '../../store/actionMessages';
import { useMeasurementStore } from '../../store/measurementStore';

/**
 * "Siparişi Onayla". Eksik ölçü / fiyatı eksik satır yoksa onaysız onaylar; varsa şeritteki metinle
 * (`orderWarningText`) sorar, "Yine de Onayla" ile onaylar.
 */
export function confirmLockOrder(order: Order) {
  const lock = () =>
    withOrderMessage(order.id, ORDER_MESSAGES.orderCompleted, () => useMeasurementStore.getState().lockOrder(order.id, new Date().toISOString()));
  const warning = orderWarningText(order);
  if (warning === null) {
    lock();
    return;
  }
  AppAlert.alert('Sipariş eksiklerle onaylansın mı?', warning, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Yine de Onayla', onPress: lock },
  ]);
}

/** Teklif ve föyler eksik işte de açılır; önce uyarılır. */
export function openWithMissingWarning(order: Order, open: () => void) {
  const warning = orderWarningText(order);
  if (warning === null) {
    open();
    return;
  }
  AppAlert.alert('Eksikler var', warning, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Yine de Aç', onPress: open },
  ]);
}

const COMPLETION_TEXT: Record<CompletionKind, { title: string; body: string }> = {
  installed: { title: 'Montaj yapıldı mı?', body: 'İş tamamlandı olarak işaretlenir.' },
  delivered: { title: 'İş montajsız teslim edildi mi?', body: 'İş montaj yapılmadan tamamlandı olarak işaretlenir.' },
};

/** `answered`: düğmenin kendisi cevapsa ("Evet, Yapıldı") yalnız eksik varken sorulur. */
export function confirmCompletion(order: Order, kind: CompletionKind, answered: boolean) {
  const text = kind === 'installed' ? ORDER_MESSAGES.jobCompleted : ORDER_MESSAGES.jobDelivered;
  const complete = () =>
    withOrderMessage(order.id, text, () => useMeasurementStore.getState().completeOrder(order.id, new Date().toISOString(), kind));
  const warning = orderWarningText(order);
  if (warning === null && answered) {
    complete();
    return;
  }
  AppAlert.alert(COMPLETION_TEXT[kind].title, warning ?? COMPLETION_TEXT[kind].body, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: warning === null ? 'Tamamla' : 'Yine de Tamamla', onPress: complete },
  ]);
}

export function confirmReopenCompletion(orderId: string) {
  AppAlert.alert('Tamamlandı geri alınsın mı?', 'İş yeniden onaylandı durumuna döner.', [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Geri Al', onPress: () => withOrderMessage(orderId, ORDER_MESSAGES.completionUndone, () => useMeasurementStore.getState().reopenCompletion(orderId)) },
  ]);
}

/**
 * İptal (Teslim Revize BE): her zaman onaylı. İptal sipariş düzenlenemez, fiyat ve raporlara girmez; geri alınabilir.
 */
export function confirmCancelOrder(order: Pick<Order, 'id' | 'number'>) {
  AppAlert.alert(
    `İş ${formatOrderNumber(order.number)} iptal edilsin mi?`,
    'İptal edilen iş düzenlenemez, fiyat ve raporlara girmez. İstediğiniz zaman geri alabilirsiniz.',
    [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'İptal Et', style: 'destructive', onPress: () => withOrderMessage(order.id, ORDER_MESSAGES.orderCancelled, () => useMeasurementStore.getState().cancelOrder(order.id, new Date().toISOString())) },
    ],
  );
}

/** İptali geri alma: onaylı. İş iptalden önceki durumuna döner. */
export function confirmUncancelOrder(order: Pick<Order, 'id' | 'number' | 'lockedAt' | 'completedAt'>) {
  const body =
    order.lockedAt === null
      ? 'İş yeniden "Ölçü alınıyor" durumuna döner ve düzenlenebilir.'
      : `İş yeniden "${isOrderCompleted(order) ? 'Tamamlandı' : 'Onaylandı'}" durumuna döner. Düzenlemek için önce düzenlemeye açmanız gerekir.`;
  AppAlert.alert(`İş ${formatOrderNumber(order.number)} iptali geri alınsın mı?`, body, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'İptali Geri Al', onPress: () => withOrderMessage(order.id, ORDER_MESSAGES.orderUncancelled, () => useMeasurementStore.getState().uncancelOrder(order.id)) },
  ]);
}

/**
 * Kilit açma (L-d): her zaman onaylı; imzalı sözleşme varsa üç düğme: Vazgeç / İmzalar Kalsın, Aç / İmzaları Sil ve Aç (S-g, Teslim Revize P3). Özet kartındaki "Siparişi Düzenlemeye
 * Aç" ile iki şeritteki "Düzenlemek için aç" aynı bu fonksiyonu çağırır.
 */
export function confirmUnlockOrder(orderId: string) {
  const unlock = () =>
    withOrderMessage(orderId, ORDER_MESSAGES.orderUnlocked, () => useMeasurementStore.getState().unlockOrder(orderId));
  const unlockKeepingContract = () =>
    withOrderMessage(orderId, ORDER_MESSAGES.orderUnlocked, () =>
      useMeasurementStore.getState().unlockOrder(orderId, { keepContract: true, at: new Date().toISOString() })
    );
  const signed = hasAnySignature(useMeasurementStore.getState().orders.find((order) => order.id === orderId)?.contract);
  if (signed) {
    // İmzalı sözleşme var (S-g, P3): imzalar kalabilir (sözleşme imzalandığı haliyle durur) ya da silinip yeniden imzalatılır.
    AppAlert.alert(
      'İş düzenlemeye açılsın mı?',
      'Bu işin imzalı sözleşmesi var. İmzalar kalırsa sözleşme imzalandığı haliyle durur, yaptığınız değişiklikler sözleşmeye yansımaz. Yeni içeriği imzalatmak için imzaları silin.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'İmzalar Kalsın, Aç', onPress: unlockKeepingContract },
        { text: 'İmzaları Sil ve Aç', style: 'destructive', onPress: unlock },
      ],
    );
    return;
  }
  AppAlert.alert('İş düzenlemeye açılsın mı?', 'Sipariş onayı kalkar; ölçüler ve fiyatlar yeniden değiştirilebilir.', [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Düzenlemeye Aç', onPress: unlock },
  ]);
}
