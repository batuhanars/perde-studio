import { useContext } from 'react';
import { Pressable, View } from 'react-native';

import { AppAlert } from '../../store/alertStore';
import { AppText } from '../../components/ui/AppText';
import { notInShopCount, notInShopSummary, type SupplyCounts } from '@shared/domain/supplyStatus';
import { useAccountReadOnly } from '../../store/authStore';
import { TOUCH } from '../../theme/layout';
import { SupplyFrozenContext } from './SupplyStatusChip';

/**
 * Liste başındaki durum şeridi (Teslim Revize AK): solda `N ürün henüz mağazada değil` ya da `Tüm ürünler mağazada`
 * (bildirimle aynı metin yardımcısı), sağda yalnız `not_ordered > 0` iken `Tümünü Sipariş Verildi Yap` (onaylı).
 * Kilitli siparişte de çalışır. Dar ekranda metin satıra kayar, düğme boyunu korur.
 */
export function SupplyStrip({ counts, onMarkAllOrdered }: { counts: SupplyCounts; onMarkAllOrdered: () => void }) {
  const missing = notInShopCount(counts) > 0;
  const readOnly = useAccountReadOnly() || useContext(SupplyFrozenContext); // iptal sipariş: düğme gizli (BE2)

  function confirm() {
    AppAlert.alert('Tümünü Sipariş Verildi Yap', `${counts.not_ordered} ürün "Sipariş verildi" olacak.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Uygula', onPress: onMarkAllOrdered },
    ]);
  }

  return (
    <View
      className={`flex-row items-center justify-between gap-3 rounded-[14px] border px-4 py-2.5 ${
        missing ? 'border-eksik-border bg-eksik-bg-alt' : 'border-primary-border bg-primary-light'
      }`}
    >
      <AppText variant="body" className={`min-w-0 flex-1 font-sans-semibold text-[15px] ${missing ? 'text-eksik-dark' : 'text-primary-dark'}`}>
        {notInShopSummary(counts)}
      </AppText>
      {counts.not_ordered > 0 && !readOnly && (
        <Pressable
          onPress={confirm}
          accessibilityLabel="Tümünü Sipariş Verildi Yap"
          className="items-center justify-center rounded-[10px] border border-eksik-border bg-white px-4"
          style={{ minHeight: TOUCH.rowMin }}
        >
          <AppText variant="body" className="font-sans-bold text-[14.5px] text-eksik-dark">
            Tümünü Sipariş Verildi Yap
          </AppText>
        </Pressable>
      )}
    </View>
  );
}
