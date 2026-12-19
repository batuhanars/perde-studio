import { Platform } from 'react-native';

import appConfig from '../../app.json';

/**
 * Cihaz bilgisi (Cihaz Bilgisi contract §3). Yalnız sürüm ve model: seri no, reklam kimliği, konum toplanmaz.
 * Uygulama sürümü `app.json`'dan (derleme APK ile birlikte olduğundan doğrudur); Android sürümü ve model
 * React Native çekirdeğinden. Yeni paket yok.
 */
export interface DeviceInfo {
  appVersion: string;
  appBuild: number;
  osVersion: string;
  deviceModel: string;
}

/** Sunucudaki `check` sınırlarıyla aynı (`client_devices`). */
export const OS_VERSION_MAX = 32;
export const DEVICE_MODEL_MAX = 64;
const UNKNOWN_MODEL = 'unknown';

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function resolveOsVersion(): string {
  const constants = Platform.constants as { Release?: unknown } | undefined;
  const release = clean(constants?.Release);
  const api = String(Platform.Version);
  return (release === '' ? api : `${release} (API ${api})`).slice(0, OS_VERSION_MAX);
}

function resolveDeviceModel(): string {
  const constants = Platform.constants as { Manufacturer?: unknown; Model?: unknown } | undefined;
  const joined = [clean(constants?.Manufacturer), clean(constants?.Model)].filter((part) => part !== '').join(' ');
  return joined === '' ? UNKNOWN_MODEL : joined.slice(0, DEVICE_MODEL_MAX);
}

export function collectDeviceInfo(): DeviceInfo {
  return {
    appVersion: appConfig.expo.version,
    appBuild: appConfig.expo.android.versionCode,
    osVersion: resolveOsVersion(),
    deviceModel: resolveDeviceModel(),
  };
}
