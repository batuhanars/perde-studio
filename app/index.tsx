import { MeasurementScreen } from '../src/screens/measurement/MeasurementScreen';

/**
 * Kök route — bugün uygulamanın tek ekranı olan Ölçü Ekranı burada açılır
 * (Tur 0, contract §5). Tur 1'de bu route müşteri listesine devreder ve
 * ölçü ekranı `app/order/[id].tsx` gibi bir alt route'a taşınır; o taşıma
 * bu contract'ın kapsamı dışında.
 */
export default function Index() {
  return <MeasurementScreen />;
}
