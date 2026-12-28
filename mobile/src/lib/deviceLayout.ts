import { Dimensions } from 'react-native';

/** Kısa kenarı bunun altında olan cihaz telefondur (Telefon T0 contract §1). */
export const PHONE_SHORT_SIDE_DP = 600;

/** Deneme girişi anahtarı (§4). Metro değeri derlemede gömer; T2'de müşteri ekranı gelince silinir. */
export const PHONE_PROTOTYPE_ENABLED: boolean = process.env.EXPO_PUBLIC_PHONE_PROTOTYPE === '1';

/** Kısa kenara bakar: ekran dönünce sonuç değişmez. */
export function isPhoneSize(width: number, height: number): boolean {
  return Math.min(width, height) < PHONE_SHORT_SIDE_DP;
}

export function shouldShowPhonePrototype(enabled: boolean, phone: boolean): boolean {
  return enabled && phone;
}

const screen = Dimensions.get('screen');

/** Cihaz ayrımının TEK yeri; düzeni cihaz belirler, mod düğmesi yok. */
export const IS_PHONE = isPhoneSize(screen.width, screen.height);

export const SHOWS_PHONE_PROTOTYPE = shouldShowPhonePrototype(PHONE_PROTOTYPE_ENABLED, IS_PHONE);
