import { CURRENT_SCHEMA_VERSION } from '../../persistence/migrations';
import { getClient } from '../client';
import { getClientId } from '../clientId';
import { RemoteFailure, toRemoteFailure } from '../errors';
import type { PushPayload, PushResponse, SyncTransport } from './engine';
import type { PulledPayload } from '@shared/sync/mapping';
import { withPushEnvelope } from '@shared/sync/pushPayload';

/**
 * Senkron ağ katmanı (Senkron K4b-3): `sync_push` ve `sync_pull` RPC'leri (K4a). Supabase'e `client.ts`
 * üzerinden dokunan tek senkron dosyası. Hata durumunda yalnız `RemoteFailure` fırlatır.
 */

/** Durum çağrısındaki 8 sn değil: ilk yükleme parçası büyük olabilir (contract §5.1 madde 3). */
export const SYNC_TIMEOUT_MS = 30_000;

async function call<T>(name: 'sync_push' | 'sync_pull', args: Record<string, unknown>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SYNC_TIMEOUT_MS);
  try {
    const { data, error } = await getClient().rpc(name, args).abortSignal(controller.signal);
    if (error) throw error;
    return data as T;
  } catch (error) {
    // İptal (zaman aşımı) ağ hatası sayılır: tur biter, işaretler kalır.
    if (controller.signal.aborted) throw new RemoteFailure('network', 'timeout');
    throw toRemoteFailure(error);
  } finally {
    clearTimeout(timer);
  }
}

export function createRemoteTransport(clientId: () => string = getClientId): SyncTransport {
  return {
    // Sürüm kapısı (K5): yerel şema bulutla bire bir olduğundan yerel şema sürümü istemci sürümüdür.
    // Web D1 §2c: client_id sunucunun düzenleme tutuşunu (başka istemci tutuyorsa `edit_held` reddi) denetlemesi içindir.
    push: (payload: PushPayload) =>
      call<PushResponse>('sync_push', {
        p_payload: withPushEnvelope(payload, { clientSchema: CURRENT_SCHEMA_VERSION, clientId: clientId() }),
      }),
    pull: (cursor: string | null) =>
      call<PulledPayload>('sync_pull', { p_after: cursor, p_client: CURRENT_SCHEMA_VERSION }),
  };
}
