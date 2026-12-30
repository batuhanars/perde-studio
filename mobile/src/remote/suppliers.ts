import { supplierDataFromPull, type SupplierData } from '@shared/sync/supplierWrite';
import type { PushPayload } from '@shared/sync/pushPayload';
import { getClient } from './client';
import { RemoteFailure, toRemoteFailure } from './errors';
import { createRemoteTransport } from './sync/transport';

/** Tedarikçiler (TT1): yerel şemada yoktur, sunucudan doğrudan okunur, `sync_push` ile yazılır. */

export const SUPPLIER_TIMEOUT_MS = 8_000;

/** `forbidden` = yetki, `rejected` = sunucu satırı kabul etmedi. */
export type SupplierPushError = 'network' | 'forbidden' | 'rejected' | 'update_required' | 'unknown';

const SUPPLIER_COLUMNS = 'id,name,contact_name,phone,email,address,tax_office,tax_number,note,created_at,archived_at,deleted';
const FORBIDDEN_REASONS = ['permission', 'not_visible', 'not_assignee'];

/** Silinmemiş tedarikçiler ve marka bağları (satır görünürlüğü RLS'de). Hata: `RemoteFailure`. */
export async function listSuppliers(): Promise<SupplierData> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SUPPLIER_TIMEOUT_MS);
  try {
    const client = getClient();
    const [suppliers, brands] = await Promise.all([
      client.from('suppliers').select(SUPPLIER_COLUMNS).eq('deleted', false).abortSignal(controller.signal),
      client.from('brands').select('id,supplier_id,deleted').eq('deleted', false).abortSignal(controller.signal),
    ]);
    const error = suppliers.error ?? brands.error;
    if (error) throw error;
    return supplierDataFromPull({
      cursor: '',
      company_settings: null,
      tables: { suppliers: suppliers.data ?? [], brands: brands.data ?? [] },
    });
  } catch (error) {
    if (controller.signal.aborted) throw new RemoteFailure('network', 'timeout');
    throw toRemoteFailure(error);
  } finally {
    clearTimeout(timer);
  }
}

/** Başarıda `null`. Tek satır bile reddedilirse başarı sayılmaz. */
export async function pushSuppliers(payload: PushPayload): Promise<SupplierPushError | null> {
  try {
    const { rejected } = await createRemoteTransport().push(payload);
    if (rejected.length === 0) return null;
    return FORBIDDEN_REASONS.includes(rejected[0].reason) ? 'forbidden' : 'rejected';
  } catch (error) {
    const { kind } = toRemoteFailure(error);
    return kind === 'network' || kind === 'update_required' ? kind : 'unknown';
  }
}
