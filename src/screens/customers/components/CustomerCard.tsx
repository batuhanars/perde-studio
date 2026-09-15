import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import type { Customer } from '../../../domain/customer';
import { initialsFromName } from '../../../domain/customer';

interface CustomerCardProps {
  customer: Customer;
  /**
   * Kartın SABİT genişliği, `CustomerGrid`in `computeCardWidth`iyle
   * hesaplanır (contract §7a-4 "Tur 1a-d" madde 2). Bilerek `flexGrow`a
   * bırakılmadı — tek kartken satırın tamamını kaplama hatası oradan
   * geliyordu, bkz. `customerGridLayout.ts`in JSDoc'u.
   */
  width: number;
  /** Karta dokununca (Tur 1b, contract §3: "Müşteri kartına dokunma detayı açar"). */
  onPress: () => void;
}

/**
 * Tek müşteri kartı (contract §7a). Tamamı dokunulabilir — Tur 1b'de
 * `onPress` müşteri detayına yönlendiriyor (`CustomerGrid` → `CustomersScreen`
 * → `router.push`), yönlendirme kararının kendisi bu component'in işi değil.
 *
 * **Son sipariş / sipariş sayısı her zaman "—" / "0 sipariş".** `Order` tipi
 * bu turda yok (contract §6, Tur 1c'nin işi) — müşterinin hiç siparişi
 * olmadığı durum zaten contract'ın kendi kuralı ("Müşterinin hiç siparişi
 * yoksa tarih yerine '—', rozet '0 sipariş'"), Tur 1b'de TÜM müşteriler bu
 * durumda. Sipariş verisi geldiğinde bu iki değer prop'a çevrilir.
 */
export function CustomerCard({ customer, width, onPress }: CustomerCardProps) {
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3.5 rounded-[14px] border border-line-softer bg-white p-3.5"
      style={{ minHeight: 88, width }}
    >
      <View className="items-center justify-center rounded-xl bg-primary-light" style={{ width: 52, height: 52 }}>
        <AppText variant="body" className="font-sans-bold text-[19px] text-primary-dark">
          {initialsFromName(customer.name)}
        </AppText>
      </View>

      <View className="flex-1 gap-0.5">
        <AppText variant="body" className="font-sans-bold text-[19px] text-text" numberOfLines={1}>
          {customer.name}
        </AppText>
        <AppText variant="measurement" className="text-[17px] text-text-muted" numberOfLines={1}>
          {customer.phone ?? '—'}
        </AppText>
      </View>

      <View className="items-end gap-1.5">
        <AppText variant="measurement" className="text-[17px] font-num-semibold text-text-secondary">
          —
        </AppText>
        <View className="rounded-full bg-primary-light px-2.5 py-[3px]">
          <AppText variant="body" className="font-sans-bold text-[13px] text-primary-dark">
            0 sipariş
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}
