import { installForegroundHandler, loadNotifications } from './reminderScheduler';

/** Cihazın bildirim izni, kanalı ve FCM cihaz kaydı (`expo-notifications`; Expo bildirim servisi kullanılmaz). */

// Sunucunun gönderdiği `channel_id` ile aynı. Android kurulmuş kanalın titreşimini değiştirmez: ayar değişirse ad da değişir.
export const PUSH_CHANNEL_ID = 'reminders-2';
export const PUSH_CHANNEL_NAME = 'Hatırlatmalar';
/** Bekle, titre, dur, titre (ms): ses açıkken de cepte fark edilsin (sahibi, 2026-12-29). */
const VIBRATION_PATTERN = [0, 700, 300, 700];
const BRAND_COLOR = '#16304E';
const DEVICE_TIMEOUT_MS = 8_000;

export type PushPermission = 'granted' | 'denied' | 'unknown';

/** İnternet yokken cihaz çağrısı askıda kalmasın (çıkış beklemez). */
function withTimeout<T>(work: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), DEVICE_TIMEOUT_MS);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

async function ensurePushChannel(): Promise<void> {
  const notifications = loadNotifications();
  await notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
    name: PUSH_CHANNEL_NAME,
    importance: notifications.AndroidImportance.HIGH,
    enableVibrate: true,
    vibrationPattern: VIBRATION_PATTERN,
    lightColor: BRAND_COLOR,
  });
}

export async function pushPermission(): Promise<PushPermission> {
  try {
    const current = await loadNotifications().getPermissionsAsync();
    if (current.granted) return 'granted';
    return current.status === 'denied' ? 'denied' : 'unknown';
  } catch {
    return 'unknown';
  }
}

/** Kanal izinden ÖNCE kurulur (Android 13+). Yalnız kullanıcı "aç" dediğinde çağrılır. */
export async function requestPushPermission(): Promise<boolean> {
  try {
    await ensurePushChannel();
    const notifications = loadNotifications();
    if ((await notifications.getPermissionsAsync()).granted) return true;
    return (await notifications.requestPermissionsAsync()).granted;
  } catch (error) {
    console.warn('Bildirim izni istenemedi', error);
    return false;
  }
}

/** Firebase yapılandırılmamışsa ya da internet yoksa atar. */
export async function devicePushToken(): Promise<string> {
  await ensurePushChannel();
  return String((await withTimeout(loadNotifications().getDevicePushTokenAsync())).data);
}

/** Cihazdaki FCM kaydını geçersiz kılar; yapılamadıysa `false`. */
export async function discardDevicePushToken(): Promise<boolean> {
  try {
    await withTimeout(loadNotifications().unregisterForNotificationsAsync());
    return true;
  } catch {
    return false;
  }
}

/**
 * Uygulama açıkken gelen bildirim. Cihaz kaydı dinleyicisi BİLEREK yok: Android'de `getDevicePushTokenAsync` aynı
 * olayı kendisi yayar (sonsuz tur). Değişen kayıt açılışta ve öne gelince yazılır.
 */
export function listenPushReceived(received: () => void): () => void {
  try {
    const notifications = loadNotifications();
    installForegroundHandler(notifications);
    const subscription = notifications.addNotificationReceivedListener(received);
    return () => subscription.remove();
  } catch (error) {
    console.warn('Bildirim dinlenemedi', error);
    return () => {};
  }
}
