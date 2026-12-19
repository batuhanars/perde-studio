import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';

import { ColorPickerModal } from '../../../components/shared/ColorPickerModal';
import { AppText } from '../../../components/ui/AppText';
import { optionsFormRows, type ChipChoice, type OptionsAction, type OptionsRow } from '@shared/domain/optionsForm';
import { trimSwitchOn } from '@shared/domain/productOptions';
import type { CurtainSide, ProductLayer, Window } from '@shared/domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { ToggleSwitch } from './ToggleSwitch';

interface ProductOptionsContentProps {
  win: Window;
  /** Katman her render'da `win`den okunur (değişiklikler anında görünür); çağıran seçeneği olan bir katman verir. */
  layer: ProductLayer;
}

const SECTION_TITLE_CLASS = 'font-sans-bold text-[12px] tracking-[0.1em] text-text-label';

/**
 * Ürün seçenekleri (Teslim Revize L5): tek ekran, çip satırları; üst seçim yapılınca alt satır belirir.
 * Seçili çipe tekrar dokunmak seçimi `null` yapar. Değişiklik ANINDA yazılır (`setLayerOptions`),
 * geri al çalışır; "Tamam" yalnız kapatır (kabuk `ProductOptionsModal`). Dokunma hedefleri en az `TOUCH.rowMin`.
 *
 * Hangi tipte hangi satırın çıkacağı ve her dokunuşun neyi yazacağı `shared/domain/optionsForm.ts`te (Web D4a2);
 * burası yalnız o satır modelini çizer, panel de aynı modeli çizer.
 */
export function ProductOptionsContent({ win, layer }: ProductOptionsContentProps) {
  const setLayerOptions = useMeasurementStore((state) => state.setLayerOptions);
  const setLayerChainSide = useMeasurementStore((state) => state.setLayerChainSide);
  const run = (action: OptionsAction | null) => {
    if (action === null) return;
    if (action.kind === 'patch') setLayerOptions(win.id, layer.id, action.patch);
    else setLayerChainSide(win.id, layer.id, action.side);
  };
  const rows = optionsFormRows(win, layer);
  if (rows.length === 0) return null;
  return (
    <View className="gap-4">
      {rows.map((row, index) => (
        <OptionRowView key={`${row.kind}-${index}`} row={row} run={run} />
      ))}
    </View>
  );
}

type Runner = (action: OptionsAction | null) => void;

function OptionRowView({ row, run }: { row: OptionsRow; run: Runner }): ReactNode {
  switch (row.kind) {
    case 'color':
      return <ColorPickRow title={row.title} dialogTitle={row.dialogTitle} value={row.value} onChange={(hex) => run(row.set(hex))} />;
    case 'chips':
      return <ChipSection title={row.title} choices={row.choices} run={run} />;
    case 'switch':
      return <SwitchRow label={row.label} on={row.on} onToggle={() => run(row.action)} />;
    case 'stepper':
      return (
        <View className="gap-1.5">
          <AppText variant="label" className={SECTION_TITLE_CLASS}>
            {row.title}
          </AppText>
          <View className="flex-row items-center justify-between">
            <StepperButton label={row.decreaseLabel} symbol="−" disabled={row.decrease === null} onPress={() => run(row.decrease)} />
            <AppText variant="measurement" className="min-w-[56px] text-center font-num-semibold text-[26px]">
              {String(row.value)}
            </AppText>
            <StepperButton label={row.increaseLabel} symbol="+" disabled={false} onPress={() => run(row.increase)} />
          </View>
        </View>
      );
    case 'trim':
      return <TrimSideRow row={row} run={run} />;
    case 'text':
      return <TextRow row={row} run={run} />;
    case 'info':
      return (
        <AppText variant="subtitle" className="text-[13px] text-text-muted">
          {row.text}
        </AppText>
      );
  }
}

/** Metin satırı (plise kasa rengi): odak kaybında yazılır; pencere klavye açıkken kapanırsa bekleyen metin kapanışta yazılır. */
function TextRow({ row, run }: { row: Extract<OptionsRow, { kind: 'text' }>; run: Runner }) {
  const [text, setText] = useState(row.value);
  // Dışarıdan değişirse (çift eşine yazıldı, geri al) kutu güncel değeri gösterir.
  useEffect(() => setText(row.value), [row.value]);
  const pending = useRef({ text, row, run });
  pending.current = { text, row, run };
  useEffect(
    () => () => {
      const { text: current, row: latest, run: write } = pending.current;
      write(latest.set(current));
    },
    []
  );
  const commit = () => run(row.set(text));
  return (
    <View className="gap-1.5">
      <AppText variant="label" className={SECTION_TITLE_CLASS}>
        {row.title}
      </AppText>
      <TextInput
        allowFontScaling={false}
        value={text}
        autoCapitalize="words"
        onChangeText={setText}
        onEndEditing={commit}
        onBlur={commit}
        placeholder={row.placeholder}
        placeholderTextColor="#8B999B"
        accessibilityLabel={row.accessibilityLabel}
        className="rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text"
        style={{ height: TOUCH.fieldHeight }}
      />
    </View>
  );
}

/**
 * Fon süsü (Bordür, Saçak, Bulyon; Teslim Revize AI): anahtar + açılınca altında `Yön` çipleri (Sol, Sağ). Hazır yön yok:
 * anahtar açılıp yön seçilene kadar veri yazılmaz (anahtarın "açık" hali satır içi yerel durum). Yön seçilince yazılır,
 * çizim ve kalem o anda doğar. Yön seçilmeden kapanırsa süs eklenmemiş olur. Kayıtlı yönlü süs açık görünür. Seçili
 * yöne yeniden dokunmak yönü silmez; kapatma anahtarladır (`null` yazar, kalem `syncOptionAddons` ile silinir).
 */
function TrimSideRow({ row, run }: { row: Extract<OptionsRow, { kind: 'trim' }>; run: Runner }) {
  const [pending, setPending] = useState(false);
  const on = trimSwitchOn(row.value, pending);
  function toggle() {
    if (on) {
      setPending(false);
      if (row.value !== null) run(row.set(null));
    } else {
      setPending(true);
    }
  }
  return (
    <View className="gap-1.5">
      <SwitchRow label={row.label} on={on} onToggle={toggle} />
      {on && (
        <View className="gap-1.5">
          <AppText variant="label" className={SECTION_TITLE_CLASS}>
            Yön
          </AppText>
          <View className="flex-row flex-wrap gap-2">
            {row.sides.map((choice) => (
              <ChipButton
                key={choice.side}
                title="Yön"
                label={choice.label}
                on={row.value === choice.side}
                // Seçili yöne yeniden dokunmak yönü silmez; kapatma anahtarladır.
                onPress={() => run(row.set(choice.side))}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Ortak parçalar

/**
 * Serbest renk satırı (kurdele rengi Teslim Revize AG, fon rengi AI): renk örneği + `Seç` düğmesi, `ColorPickerModal`ı açar.
 * Palet yerine serbest renk; saklama alanı aynı (`ribbonColor`, `FonOptions.color`), eski palet değerleri pencerede doğru
 * konumda açılır. Pencerede `Temizle` rengi boşaltır (`null`). `dialogTitle` pencere başlığıdır, verilmezse satır başlığı.
 */
function ColorPickRow({ title, dialogTitle, value, onChange }: { title: string; dialogTitle?: string; value: string | null; onChange: (hex: string | null) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <View className="gap-1.5">
      <AppText variant="label" className={SECTION_TITLE_CLASS}>
        {title}
      </AppText>
      <View className="flex-row items-center gap-3">
        <View
          accessibilityLabel={value === null ? `${title}, seçilmedi` : `${title}, seçili`}
          className={value === null ? 'rounded-full border-[1.5px] border-dashed border-line-strong bg-white' : 'rounded-full border border-line-strong'}
          style={{ width: TOUCH.rowMin - 8, height: TOUCH.rowMin - 8, ...(value === null ? {} : { backgroundColor: value }) }}
        />
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`${title} seç`}
          className="items-center justify-center rounded-xl border border-line-strong bg-white px-5"
          style={{ minHeight: TOUCH.rowMin }}
        >
          <AppText variant="body" className="font-sans-semibold text-[15px] text-text-secondary">
            Seç
          </AppText>
        </Pressable>
      </View>
      <ColorPickerModal
        visible={open}
        title={dialogTitle ?? title}
        value={value}
        onSelect={(hex) => {
          onChange(hex);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

function ChipSection({ title, choices, run }: { title: string; choices: readonly ChipChoice[]; run: Runner }) {
  return (
    <View className="gap-1.5">
      <AppText variant="label" className={SECTION_TITLE_CLASS}>
        {title}
      </AppText>
      <View className="flex-row flex-wrap gap-2">
        {choices.map((choice) => (
          <ChipButton
            key={choice.key}
            title={title}
            label={choice.label}
            on={choice.selected}
            onPress={() => {
              // Alt bölme kalkacak ve içinde girilmiş veri varsa önce sorulur; boşsa sessiz (L3/2).
              if (choice.confirm !== null) {
                Alert.alert(choice.confirm.title, choice.confirm.message, [
                  { text: 'Vazgeç', style: 'cancel' },
                  { text: choice.confirm.confirmLabel, style: 'destructive', onPress: () => run(choice.action) },
                ]);
                return;
              }
              run(choice.action);
            }}
          />
        ))}
      </View>
    </View>
  );
}

function ChipButton({ title, label, on, onPress }: { title: string; label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${label}`}
      accessibilityState={{ selected: on }}
      className={
        on
          ? 'items-center justify-center rounded-[10px] bg-primary px-4'
          : 'items-center justify-center rounded-[10px] border border-line-soft bg-surface-alt px-4'
      }
      style={{ minHeight: TOUCH.rowMin, minWidth: 72 }}
    >
      <AppText variant="body" className={on ? 'font-sans-bold text-[15px] text-white' : 'font-sans-bold text-[15px] text-text-secondary'}>
        {label}
      </AppText>
    </Pressable>
  );
}

function SwitchRow({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }): ReactNode {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      className="flex-row items-center gap-3"
      style={{ minHeight: TOUCH.rowMin }}
    >
      <AppText variant="body" className="font-sans-semibold text-[15px] text-text-secondary">
        {label}
      </AppText>
      <ToggleSwitch on={on} />
    </Pressable>
  );
}

function StepperButton({ label, symbol, disabled, onPress }: { label: string; symbol: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={disabled ? 'items-center justify-center rounded-xl border border-line-soft bg-surface-alt opacity-40' : 'items-center justify-center rounded-xl border border-line-strong bg-white'}
      style={{ width: TOUCH.buttonMin, height: TOUCH.buttonMin }}
    >
      <AppText variant="body" className="font-sans-bold text-[24px] text-text-secondary">
        {symbol}
      </AppText>
    </Pressable>
  );
}
