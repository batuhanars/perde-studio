import { useRef, useState } from 'react';
import { Pressable, TextInput, type TextInputProps, View } from 'react-native';

import type { Brand } from '@shared/domain/brand';
import { foldTurkish } from '@shared/domain/customer';
import { createSupplier, editSupplier, filterTaxNumberInput, type Supplier, type SupplierInput } from '@shared/domain/supplier';
import { newId } from '@shared/lib/id';
import { compareTurkish } from '@shared/lib/text';
import { AppAlert } from '../../store/alertStore';
import { FormModal } from '../../components/shared/FormModal';
import { useFieldChain } from '../../components/shared/useFieldChain';
import { AppText } from '../../components/ui/AppText';
import { MESSAGES } from '../../lib/messages';
import { useCatalogStore } from '../../store/catalogStore';
import { showMessage } from '../../store/messageStore';
import { useSupplierStore } from '../../store/supplierStore';
import { TOUCH } from '../../theme/layout';
import { SUPPLIER_ERROR_TEXT, SUPPLIER_TEXT } from './supplierTexts';

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';

const FIELDS: readonly (readonly [keyof SupplierInput, TextInputProps])[] = [
  ['name', { autoCapitalize: 'words' }],
  ['contactName', { autoCapitalize: 'words' }],
  ['phone', { keyboardType: 'phone-pad' }],
  ['email', { keyboardType: 'email-address', autoCapitalize: 'none', autoCorrect: false }],
  ['address', {}],
  ['taxOffice', {}],
  ['taxNumber', { keyboardType: 'number-pad' }],
  ['note', {}],
];

function formFrom(supplier: Supplier | null): SupplierInput {
  return {
    name: supplier?.name ?? '',
    contactName: supplier?.contactName ?? '',
    phone: supplier?.phone ?? '',
    email: supplier?.email ?? '',
    address: supplier?.address ?? '',
    taxOffice: supplier?.taxOffice ?? '',
    taxNumber: supplier?.taxNumber ?? '',
    note: supplier?.note ?? '',
  };
}

interface SupplierFormBoxProps {
  /** `null`: yeni kayıt. */
  supplier: Supplier | null;
  writable: boolean;
  online: boolean;
  onClose: () => void;
}

function SecondaryButton({ label, danger, disabled, onPress }: { label: string; danger?: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`flex-1 items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-4 ${disabled ? 'opacity-40' : ''}`}
      style={{ minHeight: TOUCH.buttonMin }}
    >
      <AppText className={`font-sans-bold text-[16px] ${danger ? 'text-danger-fg' : 'text-text-secondary'}`}>{label}</AppText>
    </Pressable>
  );
}

/** Tedarikçi ekle / düzenle (salt okunurda ayrıntı). Her açılışta yeniden kurulur; hata olunca girilenler durur. */
export function SupplierFormBox({ supplier, writable, online, onClose }: SupplierFormBoxProps) {
  const data = useSupplierStore((state) => state.data);
  const brands = useCatalogStore((state) => state.brands);
  const suppliers = data?.suppliers ?? [];
  const links = data?.links ?? {};
  // Kimlik form boyunca sabit: başarısız kayıt yinelenince ikinci tedarikçi açılmaz.
  const [id] = useState(() => supplier?.id ?? newId());
  const [createdAt] = useState(() => new Date().toISOString());
  const [form, setForm] = useState(() => formFrom(supplier));
  const [initial] = useState(() => new Set(Object.keys(links).filter((brandId) => links[brandId] === id)));
  const [selected, setSelected] = useState<ReadonlySet<string>>(initial);
  const [brandQuery, setBrandQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const chain = useFieldChain(FIELDS.length);

  /** Güncel hâl (arşivle sonrası düğme yazısı için). */
  const current = suppliers.find((item) => item.id === id) ?? supplier;
  const others = suppliers.filter((item) => item.id !== id);
  const same = others.find((item) => form.name.trim() !== '' && foldTurkish(item.name.trim()) === foldTurkish(form.name.trim()));
  const pickable = brands
    .filter((brand) => brand.archivedAt === null || selected.has(brand.id) || initial.has(brand.id))
    .sort((a, b) => compareTurkish(a.name, b.name));
  const needle = foldTurkish(brandQuery.trim());
  const shown = pickable.filter((brand: Brand) => (writable || selected.has(brand.id)) && foldTurkish(brand.name).includes(needle));
  const moving = pickable.flatMap((brand) => {
    const owner = selected.has(brand.id) ? others.find((item) => item.id === links[brand.id]) : undefined;
    return owner === undefined ? [] : [{ brand, owner }];
  });
  const linked = Object.values(links).includes(id);

  function change(key: keyof SupplierInput, value: string) {
    setForm((previous) => ({ ...previous, [key]: key === 'taxNumber' ? filterTaxNumberInput(value) : value }));
    setError(null);
  }

  function toggle(brandId: string) {
    const next = new Set(selected);
    if (!next.delete(brandId)) next.add(brandId);
    setSelected(next);
    setError(null);
  }

  /** Tek seferde tek yazma; başarıda mesaj ve kapanış, hatada form durur. */
  async function run(write: () => Promise<keyof typeof SUPPLIER_ERROR_TEXT | 'unchanged' | null>, message: string) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    const result = await write();
    running.current = false;
    setBusy(false);
    if (result !== null && result !== 'unchanged') {
      setError(SUPPLIER_ERROR_TEXT[result]);
      return;
    }
    if (result === null) showMessage(message);
    onClose();
  }

  function save() {
    const outcome =
      supplier === null ? createSupplier(form, suppliers, createdAt, id) : editSupplier(supplier, form, suppliers);
    if (!outcome.ok) {
      setError(SUPPLIER_ERROR_TEXT[outcome.reason]);
      return;
    }
    const change = {
      add: [...selected].filter((brandId) => !initial.has(brandId)),
      remove: [...initial].filter((brandId) => !selected.has(brandId) && links[brandId] === id),
    };
    // Arşiv durumu formda değişmez: güncel olan korunur.
    const next = { ...outcome.supplier, archivedAt: current?.archivedAt ?? null };
    const previous = supplier === null ? undefined : (current ?? supplier);
    void run(
      () => useSupplierStore.getState().save(next, previous, change),
      supplier === null ? MESSAGES.supplierAdded : MESSAGES.supplierSaved
    );
  }

  function toggleArchive(target: Supplier) {
    const archivedAt = target.archivedAt === null ? new Date().toISOString() : null;
    void run(
      () => useSupplierStore.getState().setArchived(target, archivedAt),
      archivedAt === null ? MESSAGES.supplierRestored : MESSAGES.supplierArchived
    );
  }

  function confirmDelete(target: Supplier) {
    AppAlert.alert(SUPPLIER_TEXT.deleteTitle(target.name), SUPPLIER_TEXT.deleteDescription, [
      { text: SUPPLIER_TEXT.cancel, style: 'cancel' },
      {
        text: SUPPLIER_TEXT.delete,
        style: 'destructive',
        onPress: () => void run(() => useSupplierStore.getState().remove(target), MESSAGES.supplierDeleted),
      },
    ]);
  }

  return (
    <FormModal
      visible
      title={supplier === null ? SUPPLIER_TEXT.newTitle : SUPPLIER_TEXT.formTitle}
      onClose={onClose}
      onSave={writable ? save : undefined}
      canSave={online && !busy && form.name.trim() !== ''}
      error={online ? error : SUPPLIER_TEXT.offlineWrite}
    >
      {FIELDS.map(([key, props], index) => (
        <View key={key} className="gap-1.5">
          <AppText variant="label">{SUPPLIER_TEXT[key]}</AppText>
          <TextInput
            allowFontScaling={false}
            {...chain.field(index)}
            {...props}
            value={form[key]}
            editable={writable}
            accessibilityLabel={SUPPLIER_TEXT[key]}
            onChangeText={(value) => change(key, value)}
            className={FIELD_CLASS}
            style={{ height: TOUCH.fieldHeight }}
          />
          {key === 'name' && same !== undefined && (
            <AppText className="font-sans-semibold text-[14.5px] text-danger-fg">{SUPPLIER_TEXT.sameName(same.name)}</AppText>
          )}
          {key === 'taxNumber' && <AppText variant="subtitle">{SUPPLIER_TEXT.taxHint}</AppText>}
        </View>
      ))}

      <View className="gap-2">
        <AppText variant="label">{SUPPLIER_TEXT.brands}</AppText>
        {writable && pickable.length > 0 && (
          <TextInput
            allowFontScaling={false}
            value={brandQuery}
            onChangeText={setBrandQuery}
            placeholder={SUPPLIER_TEXT.brandSearch}
            placeholderTextColor="#8B999B"
            accessibilityLabel={SUPPLIER_TEXT.brandSearch}
            className={FIELD_CLASS}
            style={{ height: TOUCH.fieldHeight }}
          />
        )}
        {shown.length === 0 ? (
          <AppText variant="subtitle">
            {pickable.length === 0 ? SUPPLIER_TEXT.noBrands : writable ? SUPPLIER_TEXT.noBrandMatch : '—'}
          </AppText>
        ) : (
          <View className="flex-row flex-wrap gap-2">
            {shown.map((brand) => {
              const active = selected.has(brand.id);
              return (
                <Pressable
                  key={brand.id}
                  onPress={() => toggle(brand.id)}
                  disabled={!writable}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={brand.name}
                  className={
                    active
                      ? 'justify-center rounded-full bg-primary px-4'
                      : 'justify-center rounded-full border-[1.5px] border-line-strong bg-white px-4'
                  }
                  style={{ minHeight: TOUCH.rowMin }}
                >
                  <AppText className={`font-sans-bold text-[15px] ${active ? 'text-white' : 'text-text-secondary'}`}>{brand.name}</AppText>
                </Pressable>
              );
            })}
          </View>
        )}
        {writable &&
          moving.map(({ brand, owner }) => (
            <AppText key={brand.id} variant="subtitle">
              {SUPPLIER_TEXT.moves(brand.name, owner.name)}
            </AppText>
          ))}
      </View>

      {writable && supplier !== null && current !== null && (
        <View className="gap-2">
          <View className="flex-row gap-3">
            <SecondaryButton
              label={current.archivedAt === null ? SUPPLIER_TEXT.archive : SUPPLIER_TEXT.restore}
              disabled={!online || busy}
              onPress={() => toggleArchive(current)}
            />
            <SecondaryButton label={SUPPLIER_TEXT.delete} danger disabled={!online || busy || linked} onPress={() => confirmDelete(current)} />
          </View>
          {linked && <AppText variant="subtitle">{SUPPLIER_TEXT.deleteBlocked}</AppText>}
        </View>
      )}
    </FormModal>
  );
}
