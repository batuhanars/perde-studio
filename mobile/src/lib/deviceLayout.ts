import { Dimensions } from 'react-native';

/** Kısa kenarı bunun altında olan cihaz telefondur (Telefon T0 contract §1). */
export const PHONE_SHORT_SIDE_DP = 600;

/** Telefon düzeni anahtarı (Android telefon contract §2). Metro değeri derlemede gömer; kapalıyken telefon da tablet gibi davranır. */
export const PHONE_LAYOUT_ENABLED: boolean = process.env.EXPO_PUBLIC_PHONE_LAYOUT === '1';

/** Kısa kenara bakar: ekran dönünce sonuç değişmez. */
export function isPhoneSize(width: number, height: number): boolean {
  return Math.min(width, height) < PHONE_SHORT_SIDE_DP;
}

export function usesPhoneLayout(enabled: boolean, phone: boolean): boolean {
  return enabled && phone;
}

const screen = Dimensions.get('screen');

/** Cihaz ayrımının TEK yeri; düzeni cihaz belirler, mod düğmesi yok. */
export const IS_PHONE = isPhoneSize(screen.width, screen.height);

export const SHOWS_PHONE_LAYOUT = usesPhoneLayout(PHONE_LAYOUT_ENABLED, IS_PHONE);

/** Cihazın adını söyleyen metinler: telefon düzeninde "tablet" yazmaz. */
export function deviceText(tablet: string, phone: string): string {
  return SHOWS_PHONE_LAYOUT ? phone : tablet;
}
