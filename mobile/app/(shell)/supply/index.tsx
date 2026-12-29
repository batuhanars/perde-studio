import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { PhoneSupplyScreen } from '../../../src/screens/phone/supply/PhoneSupplyScreen';
import { SupplyScreen } from '../../../src/screens/supply/SupplyScreen';

/** Ürün Takibi route'u (`/supply`, URUN_TAKIBI_CONTRACT §4). */
export default function SupplyRoute() {
  return SHOWS_PHONE_LAYOUT ? <PhoneSupplyScreen /> : <SupplyScreen />;
}
