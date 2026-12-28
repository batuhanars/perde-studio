import { useEffect } from 'react';
import { View } from 'react-native';

import { useMeasurementStore } from '../../../store/measurementStore';
import { TABLET_PLACEMENT_BOX_DP } from '../../../theme/layout';
import { PhoneMeasurementScreen } from './PhoneMeasurementScreen';
import { ensureSampleOrder } from './sampleOrder';

/** Deneme girişi (§4): örnek siparişi açar. T2'de müşteri ekranı gelince silinir. */
export function PhonePrototype() {
  const ready = useMeasurementStore((state) => state.selectedOrderId !== null);

  useEffect(() => ensureSampleOrder(TABLET_PLACEMENT_BOX_DP), []);

  return ready ? <PhoneMeasurementScreen /> : <View className="flex-1 bg-page" />;
}
