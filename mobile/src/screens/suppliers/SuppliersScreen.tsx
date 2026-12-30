import { useDeferredValue, useEffect, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { filterSupplierRows, supplierRows, type Supplier, type SupplierRow } from '@shared/domain/supplier';
import { AddButton } from '../../components/shared/AddButton';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { useAuthStore } from '../../store/authStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useSupplierStore } from '../../store/supplierStore';
import { TOUCH } from '../../theme/layout';
import { CallButton } from '../phone/calendar/CallButton';
import { useCalendarWritable } from '../phone/calendar/useCalendarWritable';
import { ScreenTopBar } from '../shell/ScreenTopBar';
import { SupplierFormBox } from './SupplierFormBox';
import { SUPPLIER_TEXT } from './supplierTexts';
import { useOnline } from './useOnline';

function Row({ row, brands, onOpen }: { row: SupplierRow; brands: readonly string[]; onOpen: () => void }) {
  const { supplier } = row;
  const contact = [supplier.contactName, supplier.phone].filter((part) => part !== null).join(' · ');
  return (
    <View className="flex-row items-center gap-3 rounded-[14px] border border-line-softer bg-white px-4 py-3">
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={supplier.name} className="min-w-0 flex-1 gap-0.5">
        <AppText className="font-sans-bold text-[17px]" numberOfLines={1}>
          {supplier.name}
        </AppText>
        {contact !== '' && (
          <AppText variant="subtitle" numberOfLines={1}>
            {contact}
          </AppText>
        )}
        {brands.length > 0 && (
          <AppText variant="subtitle" numberOfLines={2}>
            {brands.join(', ')}
          </AppText>
        )}
      </Pressable>
      {supplier.phone !== null && <CallButton name={supplier.name} phone={supplier.phone} />}
    </View>
  );
}

function Notice({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <View className="items-center gap-3 rounded-[14px] border border-line-softer bg-white p-6">
      <AppText variant="subtitle" className="text-center text-[15px]">
        {text}
      </AppText>
      {onRetry !== undefined && (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel={SUPPLIER_TEXT.retry}
          className="items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-5"
          style={{ minHeight: TOUCH.rowMin }}
        >
          <AppText className="font-sans-bold text-[15px] text-text-secondary">{SUPPLIER_TEXT.retry}</AppText>
        </Pressable>
      )}
    </View>
  );
}

/** Tabletin Tedarikçiler ekranı (`/suppliers`, TT1). */
export function SuppliersScreen() {
  const data = useSupplierStore((state) => state.data);
  const error = useSupplierStore((state) => state.error);
  const brands = useCatalogStore((state) => state.brands);
  const isOwner = useAuthStore((state) => state.status?.role === 'owner');
  const writable = useCalendarWritable() && isOwner; // yazma kapısı takvimle aynı, ayrıca yalnız yönetici
  const online = useOnline();
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [form, setForm] = useState<{ supplier: Supplier | null } | null>(null);

  // Açılışta ve internet dönünce.
  useEffect(() => {
    useSupplierStore.getState().load();
    if (online) void useSupplierStore.getState().refresh();
  }, [online]);

  const links = new Map(Object.entries(data?.links ?? {}));
  const brandNames = (supplierId: string) => brands.filter((brand) => links.get(brand.id) === supplierId).map((brand) => brand.name);
  const all = supplierRows(data?.suppliers ?? [], brands, links);
  const found = filterSupplierRows(all, deferredQuery, brandNames);
  const active = found.filter(({ supplier }) => supplier.archivedAt === null);
  const archived = found.filter(({ supplier }) => supplier.archivedAt !== null);
  const searching = deferredQuery.trim() !== '';
  // Arama sırasında eşleşen arşiv kaydı gizli kalmaz.
  const showArchived = archivedOpen || searching;
  const offline = !online || error === 'network';

  const rows = (list: SupplierRow[]) =>
    list.map((row) => (
      <Row key={row.supplier.id} row={row} brands={brandNames(row.supplier.id)} onOpen={() => setForm({ supplier: row.supplier })} />
    ));

  return (
    <View className="flex-1 bg-page">
      <ScreenTopBar title={SUPPLIER_TEXT.title} subtitle={data === null ? undefined : `${all.filter((r) => r.supplier.archivedAt === null).length} tedarikçi`} />
      <View className="flex-row gap-3 px-6 pb-3 pt-5">
        <View
          className="min-w-0 flex-1 flex-row items-center gap-2.5 rounded-xl border-[1.5px] border-line-strong bg-white px-4"
          style={{ height: TOUCH.fieldHeight }}
        >
          <MaterialIcons name="search" size={21} className="text-text-label" />
          <TextInput
            allowFontScaling={false}
            value={query}
            onChangeText={setQuery}
            placeholder={SUPPLIER_TEXT.search}
            placeholderTextColor="#8B999B"
            accessibilityLabel={SUPPLIER_TEXT.search}
            className="flex-1 font-sans text-[16.5px] text-text"
          />
        </View>
        {writable && <AddButton label={SUPPLIER_TEXT.add} onPress={() => setForm({ supplier: null })} height={TOUCH.fieldHeight} />}
      </View>

      <ScrollView className="flex-1" contentContainerClassName="gap-2.5 px-6 pb-6" keyboardShouldPersistTaps="handled">
        {data === null ? (
          offline ? (
            <Notice text={SUPPLIER_TEXT.offlineEmpty} onRetry={() => void useSupplierStore.getState().refresh()} />
          ) : error === 'unknown' ? (
            <Notice text={SUPPLIER_TEXT.loadFailed} onRetry={() => void useSupplierStore.getState().refresh()} />
          ) : (
            <Notice text={SUPPLIER_TEXT.loading} />
          )
        ) : (
          <>
            {(offline || error !== null) && (
              <AppText variant="subtitle" className="text-[14.5px]">
                {offline ? SUPPLIER_TEXT.offlineList : SUPPLIER_TEXT.loadFailed}
              </AppText>
            )}
            {all.length === 0 && <Notice text={SUPPLIER_TEXT.empty} />}
            {all.length > 0 && found.length === 0 && <Notice text={SUPPLIER_TEXT.noMatch} />}
            {rows(active)}
            {archived.length > 0 && (
              <>
                <Pressable
                  onPress={() => setArchivedOpen((open) => !open)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showArchived }}
                  accessibilityLabel={SUPPLIER_TEXT.archived}
                  className="flex-row items-center gap-2"
                  style={{ minHeight: TOUCH.rowMin }}
                >
                  <MaterialIcons name={showArchived ? 'expand-less' : 'expand-more'} size={22} className="text-text-secondary" />
                  <AppText className="font-sans-bold text-[15px] text-text-secondary">
                    {SUPPLIER_TEXT.archived} ({archived.length})
                  </AppText>
                </Pressable>
                {showArchived && rows(archived)}
              </>
            )}
          </>
        )}
      </ScrollView>

      {form !== null && <SupplierFormBox supplier={form.supplier} writable={writable} online={online} onClose={() => setForm(null)} />}
    </View>
  );
}
