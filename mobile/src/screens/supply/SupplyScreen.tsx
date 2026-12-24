import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';

import { filterSupply } from '@shared/domain/supplyFilter';
import { supplySheetBlockedReason, supplySheetSelection } from '@shared/domain/supplySheet';
import { supplyStatusLabel } from '@shared/domain/supplyStatus';
import type { PendingSupplyStatus, SupplyTrackingGroup, SupplyTrackingRow } from '@shared/domain/supplyTracking';
import { AppText } from '../../components/ui/AppText';
import { useAccountReadOnly } from '../../store/authStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { TOUCH } from '../../theme/layout';
import { ScreenTopBar } from '../shell/ScreenTopBar';
import { SupplyBottomPanel } from './SupplyBottomPanel';
import { SupplyGroupRow, SupplyItemRow, type CheckState } from './SupplyRows';
import { SupplySheetFlow, type SupplySheetRequest } from './SupplySheetFlow';
import { useSupplyList } from './useSupplyList';
import { useSupplyMarking } from './useSupplyMarking';

const STATUS_CHIPS: readonly (PendingSupplyStatus | null)[] = [null, 'not_ordered', 'ordered', 'in_production'];

type ListItem = { kind: 'group'; group: SupplyTrackingGroup } | { kind: 'row'; row: SupplyTrackingRow };

const itemKey = (item: ListItem) => (item.kind === 'group' ? `group:${item.group.key}` : item.row.key);

/**
 * Ürün Takibi (URUN_TAKIBI_CONTRACT §4, sade): bütün işlerin mağazaya gelmemiş ürünleri markaya göre, durum
 * çipleri, toplu işaretleme ve Geri Al. Çevrimdışı çalışır. Arama, marka seçimi ve yazdırma panelde.
 */
export function SupplyScreen() {
  const router = useRouter();
  const readOnly = useAccountReadOnly();
  const tracking = useSupplyList();
  const { busy, outcome, mark, markSheet, undo, dismiss } = useSupplyMarking();
  const orders = useMeasurementStore((state) => state.orders);
  const shopNameMissing = useCatalogStore((state) => state.settings.shopName === null);
  const [sheetRequest, setSheetRequest] = useState<SupplySheetRequest | null>(null);
  const [status, setStatus] = useState<PendingSupplyStatus | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const filtered = useMemo(() => filterSupply(tracking, { status, group: null, query: '', urgentOnly: false }), [tracking, status]);
  const items = useMemo<ListItem[]>(
    () => filtered.groups.flatMap((group) => [{ kind: 'group', group } as ListItem, ...group.rows.map((row): ListItem => ({ kind: 'row', row }))]),
    [filtered]
  );
  const visibleRows = useMemo(() => filtered.groups.flatMap((group) => group.rows), [filtered]);
  // Süzgeçle ya da işaretlemeyle görünmez olan satır seçili sayılmaz.
  const selectedRows = useMemo(() => visibleRows.filter((row) => selected.has(row.key)), [visibleRows, selected]);

  function chooseStatus(next: PendingSupplyStatus | null): void {
    setStatus(next);
    setSelected((current) =>
      next === null ? current : new Set(visibleRows.filter((row) => row.status === next && current.has(row.key)).map((row) => row.key))
    );
  }

  const toggle = useCallback(
    (key: string) =>
      setSelected((current) => {
        const next = new Set(current);
        if (!next.delete(key)) next.add(key);
        return next;
      }),
    []
  );

  const open = useCallback(
    (orderId: string) => {
      // Ölçü ekranından Özet'e geçişle aynı: sipariş seçilir ki düzenleme tutuşu alınsın / kimde olduğu görünsün.
      useMeasurementStore.getState().selectOrder(orderId);
      router.push(`/orders/${orderId}/summary?from=supply`);
    },
    [router]
  );

  function toggleGroup(rows: readonly SupplyTrackingRow[], on: boolean): void {
    setSelected((current) => {
      const next = new Set(current);
      for (const row of rows) {
        if (on) next.add(row.key);
        else next.delete(row.key);
      }
      return next;
    });
  }

  function groupState(rows: readonly SupplyTrackingRow[]): CheckState {
    const count = rows.filter((row) => selected.has(row.key)).length;
    if (count === 0) return 'unchecked';
    return count === rows.length ? 'checked' : 'partial';
  }

  /** Sipariş Geç (SG3): karttan föye girecek satır yoksa pasif; firma adı boşsa mevcut uyarı. */
  function sheetOrder(group: SupplyTrackingGroup) {
    if (readOnly || group.kind !== 'brand') return null;
    const selection = supplySheetSelection(group, selected, orders);
    const reason = supplySheetBlockedReason(group, selected, orders);
    return {
      disabled: selection.layers.length === 0,
      reason,
      onPress: () => {
        // Pasif görünen düğmeye dokununca nedeni söylenir (PM eki).
        if (reason !== null) {
          Alert.alert('Sipariş Geç', reason);
          return;
        }
        if (!shopNameMissing) {
          setSheetRequest({ ...selection, group: { name: group.name, brand: group.brand } });
          return;
        }
        Alert.alert('Firma adı eksik', "Belgenin başlığı için Ayarlar'dan firma adını girin.", [
          { text: 'Vazgeç', style: 'cancel' },
          { text: "Ayarlar'a Git", onPress: () => router.push('/settings?tab=shop') },
        ]);
      },
    };
  }

  /** Föyde "Evet": önizleme kapanır, föye giren satırların seçimi kalkar; mesaj ve Geri Al alt panelde görünür. */
  function sheetSent(layers: SupplySheetRequest['layers']): void {
    setSheetRequest(null);
    const sent = new Set(layers.map((layer) => layer.layerId));
    setSelected((current) => new Set([...current].filter((key) => !sent.has(key))));
    markSheet(layers);
  }

  function renderItem({ item }: { item: ListItem }) {
    if (item.kind === 'row') {
      return <SupplyItemRow row={item.row} selected={readOnly ? null : selected.has(item.row.key)} onToggle={toggle} onOpen={open} />;
    }
    const state = readOnly ? null : groupState(item.group.rows);
    return (
      <SupplyGroupRow
        name={item.group.name}
        count={item.group.rows.length}
        state={state}
        onToggle={() => toggleGroup(item.group.rows, state !== 'checked')}
        order={sheetOrder(item.group)}
      />
    );
  }

  return (
    <View className="flex-1">
      <ScreenTopBar title="Ürün Takibi" subtitle={`${tracking.total} ürün bekliyor`} />
      <View className="flex-row flex-wrap items-center gap-3 px-6 pt-4">
        {STATUS_CHIPS.map((chip) => {
          const active = chip === status;
          const label = `${chip === null ? 'Bekleyen' : supplyStatusLabel(chip)} ${chip === null ? filtered.countAll : filtered.counts[chip]}`;
          return (
            <Pressable
              key={chip ?? 'all'}
              onPress={() => chooseStatus(chip)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={label}
              className={`items-center justify-center rounded-full border px-4 ${active ? 'border-primary bg-primary' : 'border-line-strong bg-white'}`}
              style={{ minHeight: TOUCH.rowMin }}
            >
              <AppText variant="body" className={`font-sans-semibold text-[15px] ${active ? 'text-white' : 'text-text'}`}>
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {tracking.openUnorderedCount > 0 && (
        <AppText variant="body" className="px-6 pt-3 text-[14px] text-text-secondary">
          {`Açık işlerde henüz sipariş edilmemiş ${tracking.openUnorderedCount} ürün var`}
        </AppText>
      )}
      <FlatList
        className="flex-1"
        data={items}
        keyExtractor={itemKey}
        renderItem={renderItem}
        extraData={[selected, shopNameMissing, orders]}
        contentContainerClassName="pb-6"
        ListEmptyComponent={
          <AppText variant="subtitle" className="p-6 text-center text-[15px]">
            {tracking.total === 0 ? 'Bekleyen ürün yok.' : 'Bu durumda ürün yok.'}
          </AppText>
        }
      />
      <SupplyBottomPanel
        outcome={outcome}
        selectedCount={readOnly ? 0 : selectedRows.length}
        busy={busy}
        onMark={(next) =>
          mark(
            selectedRows.map((row) => ({ orderId: row.orderId, target: row.target })),
            next,
            (skippedRows) => setSelected(new Set(skippedRows))
          )
        }
        onClear={() => setSelected(new Set())}
        onUndo={undo}
        onDismiss={dismiss}
      />
      {sheetRequest !== null && <SupplySheetFlow request={sheetRequest} onSent={sheetSent} onClose={() => setSheetRequest(null)} />}
    </View>
  );
}
