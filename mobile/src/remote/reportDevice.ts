import { getClient } from './client';
import { getClientId } from './clientId';
import { collectDeviceInfo } from './deviceInfo';
import { toRemoteFailure } from './errors';

/**
 * Cihaz bilgisi bildirimi (Cihaz Bilgisi contract §3): açılışta oturum geçerli olunca ve girişten sonra bir kez.
 * Ayrı RPC; senkron yüküne girmez. Sessiz: kullanıcıya hiçbir şey göstermez, kuyruğa almaz, çağıran beklemez.
 * Başarısız olursa bayrak kalkar, sonraki oturum yenilemesinde (açılış/öne geliş) yeniden denenir.
 */
let reported = false;
let inFlight = false;

export async function reportDeviceOnce(): Promise<void> {
  if (reported || inFlight) return;
  inFlight = true;
  try {
    const info = collectDeviceInfo();
    const { error } = await getClient().rpc('report_client_device', {
      p_client_id: getClientId(),
      p_app_version: info.appVersion,
      p_app_build: info.appBuild,
      p_os_version: info.osVersion,
      p_device_model: info.deviceModel,
    });
    if (error) throw error;
    reported = true;
  } catch (error) {
    if (__DEV__) console.warn('[reportDevice]', toRemoteFailure(error).kind);
  } finally {
    inFlight = false;
  }
}

/** Çıkış Yap: sonraki girişte yeniden bildirilir. */
export function resetDeviceReport(): void {
  reported = false;
}
