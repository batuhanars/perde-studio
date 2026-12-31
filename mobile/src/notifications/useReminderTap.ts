import { usePathname, useRootNavigationState, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { SHOWS_PHONE_LAYOUT } from '../lib/deviceLayout';
import { AUTH_ENABLED } from '../remote/config';
import { markNotificationsRead } from '../remote/notifications';
import { useAuthStore } from '../store/authStore';
import { useMeasurementStore } from '../store/measurementStore';
import { useNotificationStore } from '../store/notificationStore';
import { noteNotificationEntry } from './notificationEntry';
import { loadNotifications } from './reminderScheduler';
import { NOTIFICATIONS_ROUTE, type PushData, pushDataFrom, pushTapRoute } from './pushTapTarget';
import { canOpenReminderRoute, reminderTapRoute } from './reminderTapTarget';

/**
 * Bildirime dokununca ilgili siparişin özetini açar (Teslim Revize AK, AK5). Soğuk açılışta (uygulama bildirimle
 * başladıysa) son yanıt okunur ve temizlenir, sıcak açılışta dinleyici çalışır; ikisi de hedefi BEKLEYEN duruma yazar.
 * Hedef, yönlendirici hazır ve kök yönlendirme (`/` → `/customers`) bitince (`canOpenReminderRoute`) tek seferde
 * `push` edilir: altında müşteriler kalır. `enabled` kalıcılık kapısı açıldıktan SONRA `true` olur (sipariş listesi
 * dolu). Aynı bildirim iki kez işlenmez. Hata uygulamayı düşürmez.
 *
 * Anlık bildirim (§6g) ayrıca oturumu bekler, okundu yapılır; tablette "Bildirimler" hedefi zil kutusudur.
 */
export function useReminderTap(enabled: boolean): void {
  const router = useRouter();
  const pathname = usePathname();
  const navigationReady = useRootNavigationState()?.key != null;
  const [pending, setPending] = useState<string | null>(null);
  const [tapped, setTapped] = useState<PushData | null>(null);
  const signedIn = useAuthStore((state) => state.phase === 'ready') || !AUTH_ENABLED;

  useEffect(() => {
    if (!enabled) return;
    try {
      const notifications = loadNotifications();
      const handled = new Set<string>();
      const accept = (response: import('expo-notifications').NotificationResponse) => {
        const key = `${response.notification.request.identifier}:${response.notification.date}`;
        if (handled.has(key)) return;
        handled.add(key);
        noteNotificationEntry();
        const data = response.notification.request.content.data;
        const push = pushDataFrom(data);
        if (push !== null) {
          setTapped(push);
          return;
        }
        const route = reminderTapRoute(useMeasurementStore.getState().orders, data);
        if (route !== null) setPending(route);
      };
      const last = notifications.getLastNotificationResponse();
      if (last !== null) {
        accept(last);
        notifications.clearLastNotificationResponse();
      }
      const subscription = notifications.addNotificationResponseReceivedListener(accept);
      return () => subscription.remove();
    } catch (error) {
      console.warn('Bildirim dokunması dinlenemedi', error);
    }
  }, [enabled]);

  useEffect(() => {
    if (!canOpenReminderRoute(pending, navigationReady, pathname)) return;
    setPending(null);
    router.push(pending as never);
  }, [pending, navigationReady, pathname, router]);

  useEffect(() => {
    if (tapped === null || !signedIn) return;
    const route = pushTapRoute(useMeasurementStore.getState().orders, tapped);
    if (!canOpenReminderRoute(route, navigationReady, pathname)) return;
    setTapped(null);
    if (tapped.id !== null && AUTH_ENABLED) {
      void markNotificationsRead([tapped.id])
        .catch(() => {})
        .then(() => useNotificationStore.getState().refresh());
    }
    if (route === NOTIFICATIONS_ROUTE && !SHOWS_PHONE_LAYOUT) useNotificationStore.getState().requestPanel(true);
    else if (route.startsWith('/orders/')) router.push(route as never);
    else router.navigate(route as never);
  }, [tapped, signedIn, navigationReady, pathname, router]);
}
