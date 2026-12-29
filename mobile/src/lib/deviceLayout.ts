import { Dimensions } from 'react-native';

/** Kısa kenarı bunun altında olan cihaz telefondur (Telefon T0 contract §1). */
export const PHONE_SHORT_SIDE_DP = 600;

/** Kısa kenara bakar: ekran dönünce sonuç değişmez. */
export function isPhoneSize(width: number, height: number): boolean {
  return Math.min(width, height) < PHONE_SHORT_SIDE_DP;
}

const screen = Dimensions.get('screen');

/** Cihaz ayrımının TEK yeri; düzeni cihaz belirler, mod düğmesi yok. */
export const SHOWS_PHONE_LAYOUT = isPhoneSize(screen.width, screen.height);

/** Cihazın adını söyleyen metinler: telefon düzeninde "tablet" yazmaz. */
export function deviceText(tablet: string, phone: string): string {
  return SHOWS_PHONE_LAYOUT ? phone : tablet;
}
