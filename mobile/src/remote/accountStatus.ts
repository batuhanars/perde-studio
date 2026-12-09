import type { AccountStatus } from '@shared/domain/accountAccess';
import { getClient } from './client';
import { toRemoteFailure } from './errors';

interface StatusRow {
  member_id: string;
  full_name: string;
  role: string;
  active: boolean;
  company_id: string;
  company_name: string;
  subscription_ends_on: string;
  server_now: string;
}

/** Ham RPC satırı → `AccountStatus`. `must_change_password` bilinçli olarak alınmaz. */
export function parseAccountStatusRow(row: unknown): AccountStatus | null {
  const first = Array.isArray(row) ? row[0] : row;
  if (typeof first !== 'object' || first === null) return null;
  const r = first as StatusRow;
  return {
    memberId: r.member_id,
    fullName: r.full_name,
    role: r.role === 'owner' ? 'owner' : 'staff',
    active: r.active === true,
    companyId: r.company_id,
    companyName: r.company_name,
    subscriptionEndsOn: String(r.subscription_ends_on).slice(0, 10),
    serverNow: r.server_now,
  };
}

/** Satır yoksa (firmaya bağlı olmayan kullanıcı) `null`; ağ/sunucu hatasında `RemoteFailure` fırlatır. */
export async function fetchAccountStatus(): Promise<AccountStatus | null> {
  try {
    const { data, error } = await getClient().rpc('account_status');
    if (error) throw error;
    return parseAccountStatusRow(data);
  } catch (error) {
    throw toRemoteFailure(error);
  }
}
