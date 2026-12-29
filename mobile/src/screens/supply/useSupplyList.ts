import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';

import { istanbulDayKey } from '@shared/domain/accountAccess';
import { supplyTracking, type SupplyTracking } from '@shared/domain/supplyTracking';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';

/**
 * Ürün Takibi listesi: hesap `supplyTracking` (shared), yalnız ekran öndeyken. Özet ya da ölçü ekranı üstündeyken
 * işler son görülen hâlde tutulur, oradaki her tuş listeyi yeniden hesaplatmaz; dönünce tazelenir.
 */
export function useSupplyList(includeOpenUnordered = false): SupplyTracking {
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );

  const lastOrders = useRef(useMeasurementStore.getState().orders);
  const orders = useMeasurementStore((state) => {
    if (focused) lastOrders.current = state.orders;
    return lastOrders.current;
  });
  const customers = useCustomerStore((state) => state.customers);
  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const variants = useCatalogStore((state) => state.productVariants);
  const brands = useCatalogStore((state) => state.brands);
  const reminderDays = useCatalogStore((state) => state.settings.deliveryReminderDays);
  const today = istanbulDayKey(Date.now());

  return useMemo(
    () => supplyTracking({ orders, customers, fabrics, pleatTypes, variants, brands, reminderDays, today, includeOpenUnordered }),
    [orders, customers, fabrics, pleatTypes, variants, brands, reminderDays, today, includeOpenUnordered]
  );
}
