import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { ArchiveScreen } from '../../../src/screens/archive/ArchiveScreen';
import { PhoneArchiveScreen } from '../../../src/screens/phone/archive/PhoneArchiveScreen';

/** Arşiv route'u (`/archive`, Teslim D-c); telefonda kendi sayfası. */
export default function ArchiveRoute() {
  return SHOWS_PHONE_LAYOUT ? <PhoneArchiveScreen /> : <ArchiveScreen />;
}
