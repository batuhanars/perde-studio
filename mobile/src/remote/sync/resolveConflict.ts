import { getClient } from '../client';
import { getClientId } from '../clientId';
import { toRemoteFailure } from '../errors';

export type ResolveOutcome = 'done' | 'busy' | 'offline' | 'failed';

/** Silme sorusunun cevabı: `remove` false "Kalsın", true "Yine de Sil". */
export async function resolveSyncConflict(id: string, remove: boolean): Promise<ResolveOutcome> {
  try {
    const { error } = await getClient().rpc('sync_conflict_resolve', { p_id: id, p_delete: remove, p_client_id: getClientId() });
    if (!error) return 'done';
    if (error.code === 'PY409') return 'busy';
    return toRemoteFailure(error).kind === 'network' ? 'offline' : 'failed';
  } catch (error) {
    return toRemoteFailure(error).kind === 'network' ? 'offline' : 'failed';
  }
}
