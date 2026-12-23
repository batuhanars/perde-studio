import { parseNotificationList, type NotificationList } from '@shared/domain/notifications';
import { getClient } from './client';
import { RemoteFailure, toRemoteFailure } from './errors';

/** Bildirim RPC'leri (Tablet N3): `notifications_list` ve `notifications_mark_read`. Hata yalnız `RemoteFailure`. */

export const NOTIFICATIONS_TIMEOUT_MS = 8_000;

async function call(name: 'notifications_list' | 'notifications_mark_read', args?: Record<string, unknown>): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NOTIFICATIONS_TIMEOUT_MS);
  try {
    const { data, error } = await getClient().rpc(name, args).abortSignal(controller.signal);
    if (error) throw error;
    return data;
  } catch (error) {
    if (controller.signal.aborted) throw new RemoteFailure('network', 'timeout');
    throw toRemoteFailure(error);
  } finally {
    clearTimeout(timer);
  }
}

export async function listNotifications(): Promise<NotificationList> {
  return parseNotificationList(await call('notifications_list'));
}

/** Yalnız verilen kimlikler (tablet abonelik bildirimlerini okundu yapmaz). */
export async function markNotificationsRead(ids: string[]): Promise<void> {
  await call('notifications_mark_read', { p_ids: ids });
}
