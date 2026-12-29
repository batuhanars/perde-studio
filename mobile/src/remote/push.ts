import { getClient } from './client';
import { RemoteFailure, toRemoteFailure } from './errors';

/** Telefonun anlık bildirim kaydı: `push_app_subscribe` / `push_app_unsubscribe`. Hata yalnız `RemoteFailure`. */

const PUSH_TIMEOUT_MS = 8_000;

async function call(name: 'push_app_subscribe' | 'push_app_unsubscribe', token: string): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PUSH_TIMEOUT_MS);
  try {
    const { error } = await getClient().rpc(name, { p_token: token }).abortSignal(controller.signal);
    if (error) throw error;
  } catch (error) {
    if (controller.signal.aborted) throw new RemoteFailure('network', 'timeout');
    throw toRemoteFailure(error);
  } finally {
    clearTimeout(timer);
  }
}

export const subscribePushDevice = (token: string): Promise<void> => call('push_app_subscribe', token);
export const unsubscribePushDevice = (token: string): Promise<void> => call('push_app_unsubscribe', token);
