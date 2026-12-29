import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { useMeasurementStore } from '../../../store/measurementStore';
import { type MeasureFocus, PhoneMeasureScreen } from './PhoneMeasureScreen';

/**
 * Ölçü route'unun telefon ekranı. İş yalnız ekran öne
 * gelince seçilir: altta başka işin ekranı açıksa ikisi seçimi birbirinden kapmaz.
 */
export function PhoneMeasureRoute({ id, ...focus }: { id: string } & MeasureFocus) {
  const order = useMeasurementStore((state) => state.orders.find((candidate) => candidate.id === id));
  const selected = useMeasurementStore((state) => state.selectedOrderId === id);

  useFocusEffect(
    useCallback(() => {
      const store = useMeasurementStore.getState();
      if (store.selectedOrderId !== id) store.selectOrder(id);
    }, [id])
  );

  if (order === undefined || !selected) return <View className="flex-1 bg-surface" />;
  return <PhoneMeasureScreen key={id} order={order} {...focus} />;
}
