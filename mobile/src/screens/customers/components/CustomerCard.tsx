import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { RowChevron } from '../../../components/shared/RowChevron';
import { ROW_PRESSED_CLASS } from '../../../components/shared/rowChevronStyle';
import { AppText } from '../../../components/ui/AppText';
import type { Customer } from '../../../domain/customer';
import { initialsFromName } from '../../../domain/customer';
import { formatOrderDate } from '../../../domain/order';
import { ArchiveMenuButton, type ArchiveRecordActions } from '../../archive/ArchiveMenuButton';

interface CustomerCardProps {
  customer: Customer;
  /**
   * Kartın SABİT genişliği, `CustomerCardRow`un `computeCardWidth`iyle
   * hesaplanır (contract §7a-4 "Tur 1a-d" madde 2). Bilerek `flexGrow`a
   * bırakılmadı — tek kartken satırın tamamını kaplama hatası oradan
   * geliyordu, bkz. `customerGridLayout.ts`in JSDoc'u.
   */
  width: number;
  /** Bu müşterinin sipariş sayısı — `CustomersScreen` hesaplar (contract §7a). */
  orderCount: number;
  /**
   * En son siparişin ISO tarihi, hiç siparişi yoksa `null` — `CustomerCardRow`
   * `mostRecentOrderDate`den geçirir (`CustomerOrdersSection`in kullandığı
   * aynı saf fonksiyon, DRY). `null` iken kart "—" basar (contract §7a:
   * "Müşterinin hiç siparişi yoksa tarih yerine '—'").
   */
  lastOrderDate: string | null;
  /** Karta dokununca (Tur 1b, contract §3: "Müşteri kartına dokunma detayı açar"). */
  onPress: (id: string) => void;
  /**
   * Arşiv ekranı (Arşiv Arama A-e, Teslim D-c): kart açılmaz (`onPress` yok sayılır),
   * altında soluk "Arşivlendi · GG.AA.YYYY", sağda ⋮ → "Arşivden Çıkar" / "Kalıcı Olarak Sil".
   */
  archiveActions?: ArchiveRecordActions;
}

/**
 * Tek müşteri kartı (contract §7a). Tamamı dokunulabilir — Tur 1b'de
 * `onPress` müşteri detayına yönlendiriyor (`CustomerCardRow` → `CustomersScreen`
 * → `router.push`), yönlendirme kararının kendisi bu component'in işi değil.
 *
 * **Son sipariş / sipariş sayısı gerçek veriden** (contract §7a, 1c-2d —
 * §7c-3'te PM'in bulduğu kusur: "—"/"0 sipariş" yalnız siparişi OLMAYAN
 * müşterinin hâli, varsayılan değil). `orderCount`/`lastOrderDate` prop
 * olarak gelir, bu component hesap yapmaz.
 */
export const CustomerCard = memo(function CustomerCard({
  customer,
  width,
  orderCount,
  lastOrderDate,
  onPress,
  archiveActions,
}: CustomerCardProps) {
  const archived = archiveActions !== undefined && customer.archivedAt !== null;
  return (
    <Pressable
      onPress={archived ? undefined : () => onPress(customer.id)}
      disabled={archived}
      className={`flex-row items-center gap-3.5 rounded-[14px] border border-line-softer bg-white p-3.5 ${archived ? "" : ROW_PRESSED_CLASS}`}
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
        {archived && customer.archivedAt !== null && (
          <AppText variant="body" className="font-sans-medium text-[13px] text-text-label" numberOfLines={1}>
            {`Arşivlendi · ${formatOrderDate(customer.archivedAt)}`}
          </AppText>
        )}
      </View>

      <View className="items-end gap-1.5">
        <AppText variant="measurement" className="text-[17px] font-num-semibold text-text-secondary">
          {lastOrderDate !== null ? formatOrderDate(lastOrderDate) : '—'}
        </AppText>
        <View className="rounded-full bg-primary-light px-2.5 py-[3px]">
          <AppText variant="body" className="font-sans-bold text-[13px] text-primary-dark">
            {`${orderCount} sipariş`}
          </AppText>
        </View>
      </View>

      {!archived && <RowChevron />}

      {archived && archiveActions !== undefined && (
        <ArchiveMenuButton
          label={customer.name}
          onRestore={() => archiveActions.onRestore(customer.id)}
          onDelete={archiveActions.onDelete === undefined ? undefined : () => archiveActions.onDelete?.(customer.id)}
        />
      )}
    </Pressable>
  );
});
