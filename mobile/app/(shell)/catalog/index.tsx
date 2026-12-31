import { SHOWS_PHONE_LAYOUT } from '../../../src/lib/deviceLayout';
import { CatalogScreen } from '../../../src/screens/catalog/CatalogScreen';
import { PhoneCatalogScreen } from '../../../src/screens/phone/catalog/PhoneCatalogScreen';

/** Kumaş Kataloğu route'u (`/catalog`, Fiyat contract §5a/§5b); telefonda kendi sayfası. */
export default function CatalogRoute() {
  return SHOWS_PHONE_LAYOUT ? <PhoneCatalogScreen /> : <CatalogScreen />;
}
