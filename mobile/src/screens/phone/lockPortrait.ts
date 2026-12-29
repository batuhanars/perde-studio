import * as ScreenOrientation from 'expo-screen-orientation';

import { SHOWS_PHONE_LAYOUT } from '../../lib/deviceLayout';

/**
 * Telefon dik kilitlenir. `app.json` yatay kalır: tabletin açılışı değişmez (dik kare görmez), telefonda
 * yalnız açılış görüntüsü yatay gelir.
 */
export function lockPhonePortrait(): void {
  if (!SHOWS_PHONE_LAYOUT) return;
  void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
}
