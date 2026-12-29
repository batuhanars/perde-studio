import { buildDeliveryReminders } from '@shared/domain/deliveryReminders';
import { useCatalogStore } from '../store/catalogStore';
import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import { pushRegistered } from './pushState';

/**
 * Teslim bildirimlerini işletim sistemine kuran TEK yer (Teslim Revize AK, AK3): `expo-notifications` yalnız bu
 * klasörde import edilir (dokunma kancası `useReminderTap.ts` de burada). Paket TEMBEL yüklenir (`require` çağrı
 * anında): bu modül Node testlerinde import edilince native modülü çekmez, testler paketi `jest.mock` ile değiştirir.
 *
 * Müşteriye hiçbir şey gitmez: bildirim yalnız bu cihaza, yerel, perdecinin kendisine. Sunucu bildirimi açıkken
 * (`pushState`) yerel hatırlatma durur.
 */

export const REMINDER_CHANNEL_ID = 'delivery-reminders';
export const REMINDER_CHANNEL_NAME = 'Teslim Hatırlatmaları';

type Notifications = typeof import('expo-notifications');

/** Paketi çağrı anında yükler (bkz. dosya başı). */
export function loadNotifications(): Notifications {
  return require('expo-notifications') as Notifications;
}

let handlerSet = false;
/** Son başarıyla kurulan listenin imzası: aynıysa yeniden kurulmaz, ilgisiz değişiklikler bildirim kurmaz. */
let lastSignature: string | null = null;
let queue: Promise<void> = Promise.resolve();

/** Uygulama açıkken gelen bildirim de gösterilsin (varsayılan sessizce yutar). Ses ve rozet yok. */
export function installForegroundHandler(notifications: Notifications): void {
  if (handlerSet) return;
  notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  handlerSet = true;
}

/** Kanal izin istenmeden ÖNCE kurulur (Android 13+ izin penceresi kanala bağlı). Tam zamanlı alarm izni istenmez. */
async function ensureChannel(notifications: Notifications): Promise<void> {
  await notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: REMINDER_CHANNEL_NAME,
    importance: notifications.AndroidImportance.DEFAULT,
  });
}

/** Bildirim izni şu an açık mı (istemez). Hata durumunda `false`. */
export async function reminderPermissionGranted(): Promise<boolean> {
  try {
    return (await loadNotifications().getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/**
 * Bildirim izni ister (gün ayarı ilk girilince). Önce kanal kurulur. İzin zaten açıksa pencere çıkmaz; kalıcı
 * reddedilmişse sistem pencereyi göstermez, `false` döner (çağıran uyarı + `Ayarları Aç` gösterir). Hata `false`.
 */
export async function requestReminderPermission(): Promise<boolean> {
  try {
    const notifications = loadNotifications();
    installForegroundHandler(notifications);
    await ensureChannel(notifications);
    const current = await notifications.getPermissionsAsync();
    if (current.granted) return true;
    return (await notifications.requestPermissionsAsync()).granted;
  } catch (error) {
    console.warn('Bildirim izni istenemedi', error);
    return false;
  }
}

async function runSync(now: () => Date): Promise<void> {
  try {
    // Sunucu gönderiyor (§6g): yerel hatırlatma iptal edilir ve kurulmaz.
    if (pushRegistered()) {
      if (lastSignature === 'push') return;
      await loadNotifications().cancelAllScheduledNotificationsAsync();
      lastSignature = 'push';
      return;
    }
    const reminders = buildDeliveryReminders(
      useMeasurementStore.getState().orders,
      useCustomerStore.getState().customers,
      useCatalogStore.getState().settings.deliveryReminderDays,
      now()
    );
    const signature = JSON.stringify(reminders.map((reminder) => [reminder.orderId, reminder.at.getTime(), reminder.title, reminder.body]));
    if (signature === lastSignature) return;

    const notifications = loadNotifications();
    installForegroundHandler(notifications);
    await ensureChannel(notifications);
    // İzin yok: kurulmaz, imza işlenmez (izin gelince bir sonraki tetik yeniden dener).
    if (!(await notifications.getPermissionsAsync()).granted) return;

    await notifications.cancelAllScheduledNotificationsAsync();
    for (const reminder of reminders) {
      await notifications.scheduleNotificationAsync({
        content: { title: reminder.title, body: reminder.body, data: { orderId: reminder.orderId } },
        trigger: { type: notifications.SchedulableTriggerInputTypes.DATE, date: reminder.at, channelId: REMINDER_CHANNEL_ID },
      });
    }
    lastSignature = signature;
  } catch (error) {
    // Hata uygulamayı düşürmez, kalıcılığı engellemez; imza işlenmediği için bir sonraki tetik yeniden dener.
    console.warn('Teslim bildirimleri kurulamadı', error);
  }
}

/**
 * Teslim bildirimlerini yeniden kurar: izin yoksa çıkar; kurulu tüm zamanlanmış bildirimleri iptal eder, listeyi
 * baştan kurar. Liste imzası değişmediyse hiçbir şey yapmaz. Çağrılar sıraya girer, üst üste binmez; asla hata
 * fırlatmaz. `now` yalnız testler için.
 */
export function syncReminders(now: () => Date = () => new Date()): Promise<void> {
  const run = queue.then(() => runSync(now));
  queue = run;
  return run;
}

/** YALNIZ testler: modül durumunu sıfırlar. */
export function resetReminderSchedulerForTests(): void {
  handlerSet = false;
  lastSignature = null;
  queue = Promise.resolve();
}
