import { parseClaimResult, parseEditHold, type EditClaimResult } from '@shared/domain/editHold';
import { getClientId } from './clientId';
import { getClient } from './client';
import { RemoteFailure, toRemoteFailure } from './errors';

/**
 * Düzenleme tutuşu RPC'leri (Web D1 §2b): `order_edit_claim`, `order_edit_release` ve `order_edit_status`. Supabase'e `client.ts`
 * üzerinden dokunan tek tutuş dosyası. Hata durumunda yalnız `RemoteFailure` fırlatır; çağıran "düzenlemeye izin
 * ver" kuralını (sahayı engelleme) uygular.
 */

/** Tutuş çağrısı kısa: sahada ekran bekletmesin (sync'in 30 sn'sinden ayrı). */
export const EDIT_HOLD_TIMEOUT_MS = 8_000;

async function call<T>(name: 'order_edit_claim' | 'order_edit_release' | 'order_edit_status', args: Record<string, unknown>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EDIT_HOLD_TIMEOUT_MS);
  try {
    const { data, error } = await getClient().rpc(name, args).abortSignal(controller.signal);
    if (error) throw error;
    return data as T;
  } catch (error) {
    if (controller.signal.aborted) throw new RemoteFailure('network', 'timeout');
    throw toRemoteFailure(error);
  } finally {
    clearTimeout(timer);
  }
}

/** Tutuşu almayı dener (devralma yok: tablet yalnız boş tutuşu alır). */
export async function claimOrderEdit(orderId: string): Promise<EditClaimResult> {
  const data = await call<unknown>('order_edit_claim', {
    p_order: orderId,
    p_client_kind: 'tablet',
    p_client_id: getClientId(),
    p_takeover: false,
  });
  return parseClaimResult(data);
}

/** Tutuşu ALMADAN kimde olduğunu okur (panelin `editHold.status`'ı ile aynı RPC). */
export async function orderEditStatus(orderId: string): Promise<EditClaimResult> {
  const holder = parseEditHold(await call<unknown>('order_edit_status', { p_order: orderId, p_client_id: getClientId() }));
  return { heldByMe: holder !== null && holder.clientId === getClientId(), holder };
}

/** "Düzenlemeye Aç": tutuşu bırakır (yalnız bu istemcideyse etkilidir). */
export async function releaseOrderEdit(orderId: string): Promise<void> {
  await call<unknown>('order_edit_release', { p_order: orderId, p_client_id: getClientId() });
}
