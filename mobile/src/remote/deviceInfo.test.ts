import { Platform } from 'react-native';

import appConfig from '../../app.json';
import { collectDeviceInfo, DEVICE_MODEL_MAX } from './deviceInfo';

// Cihaz Bilgisi §3: sürüm app.json'dan, Android sürümü ve model Platform'dan.
const platform = Platform as unknown as { constants: Record<string, unknown>; Version: unknown };
const original = { constants: platform.constants, Version: platform.Version };

function setPlatform(constants: Record<string, unknown> | undefined, version: unknown): void {
  Object.defineProperty(platform, 'constants', { value: constants, configurable: true });
  Object.defineProperty(platform, 'Version', { value: version, configurable: true });
}

afterEach(() => setPlatform(original.constants, original.Version));

describe('collectDeviceInfo', () => {
  it('sürümü app.json içinden okur', () => {
    setPlatform({ Release: '14', Manufacturer: 'samsung', Model: 'SM-X210' }, 34);
    const info = collectDeviceInfo();
    expect(info.appVersion).toBe(appConfig.expo.version);
    expect(info.appBuild).toBe(appConfig.expo.android.versionCode);
    expect(info.appBuild).toBeGreaterThan(0);
  });

  it('tüm alanlar varken Android sürümü ve model birleşir', () => {
    setPlatform({ Release: '14', Manufacturer: 'samsung', Model: 'SM-X210' }, 34);
    const info = collectDeviceInfo();
    expect(info.osVersion).toBe('14 (API 34)');
    expect(info.deviceModel).toBe('samsung SM-X210');
  });

  it('Release yoksa yalnız API düzeyi', () => {
    setPlatform({ Manufacturer: 'samsung', Model: 'SM-X210' }, 34);
    expect(collectDeviceInfo().osVersion).toBe('34');
  });

  it('üretici ya da model eksikse boşlar atılır', () => {
    setPlatform({ Release: '14', Manufacturer: '  ', Model: ' SM-X210 ' }, 34);
    expect(collectDeviceInfo().deviceModel).toBe('SM-X210');
  });

  it('ikisi de yoksa unknown', () => {
    setPlatform({ Release: '14' }, 34);
    expect(collectDeviceInfo().deviceModel).toBe('unknown');
    setPlatform(undefined, 34);
    expect(collectDeviceInfo().deviceModel).toBe('unknown');
  });

  it('uzun model 64 karaktere kesilir', () => {
    setPlatform({ Release: '14', Manufacturer: 'x', Model: 'm'.repeat(200) }, 34);
    expect(collectDeviceInfo().deviceModel).toHaveLength(DEVICE_MODEL_MAX);
  });
});
