import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { PhoneSettingsScreen } from '../../../src/screens/phone/settings/PhoneSettingsScreen';
import { SettingsScreen } from '../../../src/screens/settings/SettingsScreen';

/** Ayarlar route'u (`/settings`, Fiyat contract §5a/§5c); telefonda kendi sayfası. */
export default function SettingsRoute() {
  return SHOWS_PHONE_LAYOUT ? <PhoneSettingsScreen /> : <SettingsScreen />;
}
