import * as ScreenOrientation from 'expo-screen-orientation';

import { SHOWS_PHONE_LAYOUT } from '../../lib/deviceLayout';

/**
 * Telefon dik kilitlenir. Açılış anındaki yönü `plugins/withDeviceOrientation` verir (tablet yatay, telefon dik).
 */
export function lockPhonePortrait(): void {
  if (!SHOWS_PHONE_LAYOUT) return;
  void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
}
