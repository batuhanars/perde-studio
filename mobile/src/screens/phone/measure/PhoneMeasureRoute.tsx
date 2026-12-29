import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { useMeasurementStore } from '../../../store/measurementStore';
import { PhoneMeasureScreen } from './PhoneMeasureScreen';

/**
 * İşin telefon ekranı (özet ve ölçü route'ları; iş sayfası gelene kadar ikisi de ölçüyü açar). İş yalnız ekran öne
 * gelince seçilir: altta başka işin ekranı açıksa ikisi seçimi birbirinden kapmaz.
 */
export function PhoneMeasureRoute({ id }: { id: string }) {
  const order = useMeasurementStore((state) => state.orders.find((candidate) => candidate.id === id));
  const selected = useMeasurementStore((state) => state.selectedOrderId === id);

  useFocusEffect(
    useCallback(() => {
      const store = useMeasurementStore.getState();
      if (store.selectedOrderId !== id) store.selectOrder(id);
    }, [id])
  );

  if (order === undefined || !selected) return <View className="flex-1 bg-surface" />;
  return <PhoneMeasureScreen key={id} order={order} />;
}
