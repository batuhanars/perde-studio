import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';

import { filterSupply, type SupplyFilter } from '@shared/domain/supplyFilter';
import { supplySheetBlockedReason, supplySheetSelection } from '@shared/domain/supplySheet';
import { supplyStatusLabel, type SupplyStatus } from '@shared/domain/supplyStatus';
import type { PendingSupplyStatus, SupplyTrackingGroup, SupplyTrackingRow } from '@shared/domain/supplyTracking';
import { AppText } from '../../../components/ui/AppText';
import { useAccountReadOnly } from '../../../store/authStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { SearchField } from '../../customers/components/CustomerSearchParts';
import { SupplySheetFlow, type SupplySheetRequest } from '../../supply/SupplySheetFlow';
import { useSupplyList } from '../../supply/useSupplyList';
import { useSupplyMarking } from '../../supply/useSupplyMarking';
import { useSupplySelection } from '../../supply/useSupplySelection';
import { PhoneHeader } from '../PhoneHeader';
import { ENTER_SHOP_INFO, SHOP_INFO_HREF, SHOP_NAME_MISSING } from '../shopName';
import { PhoneSupplyBar } from './PhoneSupplyBar';
import { PhoneSupplyGroupHeader, PhoneSupplyRow } from './PhoneSupplyRows';

const STATUS_CHIPS: readonly (PendingSupplyStatus | null)[] = [null, 'not_ordered', 'ordered', 'in_production'];

type ListItem = { kind: 'group'; group: SupplyTrackingGroup } | { kind: 'row'; row: SupplyTrackingRow };

const itemKey = (item: ListItem) => (item.kind === 'group' ? `group:${item.group.key}` : item.row.key);

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      className={`items-center justify-center rounded-full border px-3.5 ${active ? 'border-primary bg-primary' : 'border-line-strong bg-white'}`}
      style={{ minHeight: TOUCH.rowMin }}
    >
      <AppText className={`font-sans-semibold text-[14px] ${active ? 'text-white' : 'text-text'}`}>{label}</AppText>
    </Pressable>
  );
}

/** Ürünler sekmesi: tabletteki Ürün Takibi mantığı, telefon görünümü; arama ve "yalnız acil" paneldeki gibi. */
export function PhoneSupplyScreen() {
  const router = useRouter();
  const readOnly = useAccountReadOnly();
  const [includeOpen, setIncludeOpen] = useState(false);
  const tracking = useSupplyList(includeOpen);
  const { busy, outcome, mark, markSheet, undo, dismiss } = useSupplyMarking();
  const orders = useMeasurementStore((state) => state.orders);
  const shopNameMissing = useCatalogStore((state) => state.settings.shopName === null);
  const [sheetRequest, setSheetRequest] = useState<SupplySheetRequest | null>(null);
  const [filter, setFilter] = useState<SupplyFilter>({ status: null, group: null, query: '', urgentOnly: false });

  const filtered = useMemo(() => filterSupply(tracking, filter), [tracking, filter]);
  const visibleRows = useMemo(() => filtered.groups.flatMap((group) => group.rows), [filtered]);
  const items = useMemo<ListItem[]>(
    () => filtered.groups.flatMap((group) => [{ kind: 'group', group } as ListItem, ...group.rows.map((row): ListItem => ({ kind: 'row', row }))]),
    [filtered]
  );
  const selection = useSupplySelection(visibleRows);
  const { selected, selectedRows } = selection;

  /** Süzgeç daralınca görünmeyen satır seçimden düşer (panelle aynı). */
  function changeFilter(patch: Partial<SupplyFilter>): void {
    const next = { ...filter, ...patch };
    setFilter(next);
    selection.keepOnly(filterSupply(tracking, next).groups.flatMap((group) => group.rows));
  }

  const open = useCallback((orderId: string) => router.push(`/orders/${orderId}/summary`), [router]);

  function changeStatus(row: SupplyTrackingRow, status: SupplyStatus): void {
    mark([{ orderId: row.orderId, target: row.target }], status, () => {});
  }

  function sheetAction(group: SupplyTrackingGroup) {
    if (readOnly || group.kind !== 'brand') return null;
    const reason = shopNameMissing ? SHOP_NAME_MISSING : supplySheetBlockedReason(group, selected, orders);
    return {
      reason,
      fix: shopNameMissing ? { label: ENTER_SHOP_INFO, onPress: () => router.push(SHOP_INFO_HREF as never) } : null,
      onPress: () => setSheetRequest({ ...supplySheetSelection(group, selected, orders), group: { name: group.name, brand: group.brand } }),
    };
  }

  function sheetSent(layers: SupplySheetRequest['layers']): void {
    setSheetRequest(null);
    selection.drop(new Set(layers.map((layer) => layer.layerId)));
    markSheet(layers);
  }

  function renderItem({ item }: { item: ListItem }) {
    if (item.kind === 'row') {
      return (
        <PhoneSupplyRow
          row={item.row}
          selected={readOnly ? null : selected.has(item.row.key)}
          onToggle={selection.toggle}
          onOpen={open}
          onStatus={changeStatus}
        />
      );
    }
    const allSelected = selection.groupState(item.group.rows) === 'checked';
    return (
      <PhoneSupplyGroupHeader
        group={item.group}
        allSelected={readOnly ? null : allSelected}
        onToggle={() => selection.toggleGroup(item.group.rows, !allSelected)}
        sheet={sheetAction(item.group)}
      />
    );
  }

  const unordered = tracking.openUnorderedCount;
  const filtering = filter.query.trim() !== '' || filter.urgentOnly || filter.status !== null;

  return (
    <View className="flex-1 bg-surface">
      <PhoneHeader title="Ürünler" subtitle={`${tracking.total} ürün bekliyor`} />
      <View className="gap-2 px-4 pb-2">
        <SearchField query={filter.query} onQueryChange={(query) => changeFilter({ query })} placeholder="Müşteri, iş no, model, renk" />
        {/* Tek satır, yana kayar; ekran kenarına kadar uzanır ki devamı olduğu görülsün. */}
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          className="-mx-4"
          contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
        >
          {STATUS_CHIPS.map((status) => (
            <Chip
              key={status ?? 'all'}
              label={`${status === null ? 'Bekleyen' : supplyStatusLabel(status)} ${status === null ? filtered.countAll : filtered.counts[status]}`}
              active={status === filter.status}
              onPress={() => changeFilter({ status })}
            />
          ))}
          <Chip label="Teslimi yakın" active={filter.urgentOnly} onPress={() => changeFilter({ urgentOnly: !filter.urgentOnly })} />
        </ScrollView>
        {unordered > 0 && (
          <Pressable
            onPress={() => setIncludeOpen((value) => !value)}
            accessibilityRole="button"
            className="flex-row items-center gap-3"
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText variant="subtitle" className="flex-1">
              {includeOpen
                ? `Açık işlerde henüz sipariş edilmemiş ${unordered} ürün listede`
                : `Açık işlerde henüz sipariş edilmemiş ${unordered} ürün var`}
            </AppText>
            <AppText className="font-sans-bold text-primary">{includeOpen ? 'Gizle' : 'Göster'}</AppText>
          </Pressable>
        )}
      </View>
      <FlatList
        className="flex-1"
        data={items}
        keyExtractor={itemKey}
        renderItem={renderItem}
        extraData={[selected, shopNameMissing, orders]}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <AppText variant="subtitle" className="p-6 text-center text-[15px]">
            {filtering && tracking.total > 0 ? 'Süzgece uyan ürün yok.' : 'Bekleyen ürün yok.'}
          </AppText>
        }
      />
      <PhoneSupplyBar
        outcome={outcome}
        selectedCount={readOnly ? 0 : selectedRows.length}
        busy={busy}
        onMark={(status) =>
          mark(
            selectedRows.map((row) => ({ orderId: row.orderId, target: row.target })),
            status,
            selection.replace
          )
        }
        onClear={selection.clear}
        onUndo={undo}
        onDismiss={dismiss}
      />
      {sheetRequest !== null && <SupplySheetFlow request={sheetRequest} onSent={sheetSent} onClose={() => setSheetRequest(null)} />}
    </View>
  );
}
