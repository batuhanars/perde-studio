import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, TextInput, useWindowDimensions, View } from 'react-native';

import { AppAlert } from '../../../store/alertStore';
import { ColorPickerModal } from '../../../components/shared/ColorPickerModal';
import { useCommitOnLeave } from '../../../components/shared/useCommitOnLeave';
import { AppText } from '../../../components/ui/AppText';
import { optionsFormRows, type ChipChoice, type OptionsAction, type OptionsRow } from '@shared/domain/optionsForm';
import { trimSwitchOn } from '@shared/domain/productOptions';
import type { CurtainSide, ProductLayer, Window } from '@shared/domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';
import { ToggleSwitch } from './ToggleSwitch';

interface ProductOptionsContentProps {
  win: Window;
  /** Katman her render'da `win`den okunur (değişiklikler anında görünür); çağıran seçeneği olan bir katman verir. */
  layer: ProductLayer;
}

const ROW_TITLE_CLASS = 'font-sans-semibold text-[15px] text-text-secondary';

/** Satır iskeleti (Teslim BR): solda sabit genişlikte başlık, sağda kontrol. */
function FormRow({ title, center = false, children }: { title: string; center?: boolean; children: ReactNode }) {
  const { width: screenWidth } = useWindowDimensions();
  return (
    <View className={center ? 'flex-row items-center gap-4' : 'flex-row items-start gap-4'}>
      <View className="justify-center" style={{ width: clampWidth(screenWidth, LAYOUT.optionsRowTitle), minHeight: TOUCH.rowMin }}>
        <AppText variant="body" className={ROW_TITLE_CLASS}>
          {title}
        </AppText>
      </View>
      <View className="flex-1 justify-center" style={{ minHeight: TOUCH.rowMin }}>
        {children}
      </View>
    </View>
  );
}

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
    <View className="gap-3">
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
        <FormRow title={row.title} center>
          <View className="flex-row items-center gap-2">
            <StepperButton label={row.decreaseLabel} symbol="−" disabled={row.decrease === null} onPress={() => run(row.decrease)} />
            <AppText variant="measurement" className="min-w-[56px] text-center font-num-semibold text-[26px]">
              {String(row.value)}
            </AppText>
            <StepperButton label={row.increaseLabel} symbol="+" disabled={false} onPress={() => run(row.increase)} />
          </View>
        </FormRow>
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

/** Metin satırı (plise kasa rengi): odak kaybında yazılır; bekleyen metin pencere kapanışında ve arkaya alınırken de yazılır. */
function TextRow({ row, run }: { row: Extract<OptionsRow, { kind: 'text' }>; run: Runner }) {
  const [text, setText] = useState(row.value);
  // Dışarıdan değişirse (çift eşine yazıldı, geri al) kutu güncel değeri gösterir.
  useEffect(() => setText(row.value), [row.value]);
  const commit = () => run(row.set(text));
  useCommitOnLeave(commit);
  return (
    <FormRow title={row.title}>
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
    </FormRow>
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
        <FormRow title="Yön">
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
        </FormRow>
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
    <FormRow title={title}>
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
    </FormRow>
  );
}

function ChipSection({ title, choices, run }: { title: string; choices: readonly ChipChoice[]; run: Runner }) {
  return (
    <FormRow title={title}>
      <View className="flex-row flex-wrap gap-2">
        {choices.map((choice) => (
          <ChipButton
            key={choice.key}
            title={title}
            label={choice.label}
            on={choice.selected}
            swatch={choice.swatch}
            onPress={() => {
              // Alt bölme kalkacak ve içinde girilmiş veri varsa önce sorulur; boşsa sessiz (L3/2).
              if (choice.confirm !== null) {
                AppAlert.alert(choice.confirm.title, choice.confirm.message, [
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
    </FormRow>
  );
}

function ChipButton({ title, label, on, swatch, onPress }: { title: string; label: string; on: boolean; swatch?: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${label}`}
      accessibilityState={{ selected: on }}
      className={
        on
          ? 'flex-row items-center justify-center gap-2 rounded-[10px] border border-primary bg-primary px-4'
          : 'flex-row items-center justify-center gap-2 rounded-[10px] border border-line-strong bg-white px-4'
      }
      style={{ minHeight: TOUCH.rowMin, minWidth: 72 }}
    >
      {swatch !== undefined && <View className="h-4 w-4 rounded-full border border-line-strong" style={{ backgroundColor: swatch }} />}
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
    >
      <FormRow title={label}>
        <ToggleSwitch on={on} />
      </FormRow>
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
