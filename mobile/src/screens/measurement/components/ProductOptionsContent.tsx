import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { layerHasEnteredData, pliseLowerRemovedBy } from '../../../domain/layerOptions';
import { PAIR_PART_LABELS } from '../../../domain/product';
import {
  driveChoices,
  jaluziVariants,
  needsPower,
  needsSide,
  OPTION_LABELS,
  type DikeyStorOpening,
  type DriveKind,
  type DriveOptions,
  type JaluziMaterial,
  type MotorPower,
  type OptionsPatch,
  type PliseKind,
  type TulGather,
} from '../../../domain/productOptions';
import type { CurtainSide, DikeyStorLayer, FonLayer, JaluziLayer, PliseLayer, ProductLayer, StorLayer, TulLayer, Window, ZebraLayer } from '../../../domain/types';
import { normalizeOptionalText } from '../../../lib/text';
import { useMeasurementStore } from '../../../store/measurementStore';
import { FON_COLORS } from '../../../theme/fonColors';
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
 * Satırlar tipe göre: jaluzi (malzeme, mm/tür, çalışma şekli, güç, yön, kurdele, zıgıl), stor (çalışma
 * şekli, çıta, lazer), zebra (çalışma şekli), dikey stor (açılma, çalışma şekli, lazer), plise (tür, kasa
 * rengi), tül (toplama), fon (renk, toplama, bordür/saçak/bulyon). Seçenek kuralları `productOptions`te.
 */
export function ProductOptionsContent({ win, layer }: ProductOptionsContentProps) {
  const setLayerOptions = useMeasurementStore((state) => state.setLayerOptions);
  const patch = (next: OptionsPatch) => setLayerOptions(win.id, layer.id, next);

  switch (layer.type) {
    case 'jaluzi':
      return <JaluziRows layer={layer} patch={patch} />;
    case 'stor':
      return <StorRows layer={layer} patch={patch} />;
    case 'zebra':
      return <DriveRows layer={layer} patch={patch} />;
    case 'dikey_stor':
      return <DikeyStorRows layer={layer} patch={patch} />;
    case 'plise':
      return <PliseRows win={win} layer={layer} patch={patch} />;
    case 'tul':
      return <TulRows layer={layer} patch={patch} />;
    case 'fon':
      return <FonRows layer={layer} patch={patch} />;
    default:
      return null;
  }
}

type Patcher = (next: OptionsPatch) => void;

// ---------------------------------------------------------------------------
// Tipe göre satırlar

function JaluziRows({ layer, patch }: { layer: JaluziLayer; patch: Patcher }) {
  const { material, variant, ribbon, ribbonColor, zigil } = layer.options;
  const variants = jaluziVariants(material);
  return (
    <View className="gap-4">
      <ChipSection
        title="Malzeme"
        choices={(['metal', 'wood', 'fabric'] as const).map((value) => ({ value, label: OPTION_LABELS.material[value] }))}
        selected={material}
        onSelect={(value: JaluziMaterial | null) => patch({ material: value })}
      />
      {variants.length > 0 && (
        <ChipSection
          title={material === 'fabric' ? 'Tür' : 'Ölçü'}
          choices={variants.map((value) => ({ value, label: value }))}
          selected={variant}
          onSelect={(value: string | null) => patch({ variant: value })}
        />
      )}
      <DriveRows layer={layer} patch={patch} />
      <SwitchRow label="Kurdele" on={ribbon} onToggle={() => patch({ ribbon: !ribbon })} />
      {ribbon && <ColorDots title="Kurdele Rengi" value={ribbonColor} onChange={(hex) => patch({ ribbonColor: hex })} />}
      <ChipSection
        title="Zıgıl"
        choices={[
          { value: true, label: 'Evet' },
          { value: false, label: 'Hayır' },
        ]}
        selected={zigil}
        onSelect={(value: boolean | null) => patch({ zigil: value })}
      />
    </View>
  );
}

function StorRows({ layer, patch }: { layer: StorLayer; patch: Patcher }) {
  const { slatCount, laser } = layer.options;
  return (
    <View className="gap-4">
      <DriveRows layer={layer} patch={patch} />
      <View className="gap-1.5">
        <AppText variant="label" className={SECTION_TITLE_CLASS}>
          Çıta Adedi
        </AppText>
        <View className="flex-row items-center gap-3">
          <StepperButton label="Çıtayı azalt" symbol="−" disabled={slatCount <= 0} onPress={() => patch({ slatCount: Math.max(slatCount - 1, 0) })} />
          <AppText variant="measurement" className="min-w-[56px] text-center font-num-semibold text-[26px]">
            {String(slatCount)}
          </AppText>
          <StepperButton label="Çıtayı artır" symbol="+" disabled={false} onPress={() => patch({ slatCount: slatCount + 1 })} />
        </View>
      </View>
      <SwitchRow label="Lazer Kesim" on={laser} onToggle={() => patch({ laser: !laser })} />
    </View>
  );
}

function DikeyStorRows({ layer, patch }: { layer: DikeyStorLayer; patch: Patcher }) {
  const { opening, laser } = layer.options;
  return (
    <View className="gap-4">
      <ChipSection
        title="Açılma"
        choices={(['left', 'right', 'center'] as const).map((value) => ({ value, label: OPTION_LABELS.opening[value] }))}
        selected={opening}
        onSelect={(value: DikeyStorOpening | null) => patch({ opening: value })}
      />
      <DriveRows layer={layer} patch={patch} />
      <SwitchRow label="Lazer Kesim" on={laser} onToggle={() => patch({ laser: !laser })} />
    </View>
  );
}

/** Çalışma şekli → güç → yön: üst seçim yapılınca alt satır belirir (kural `driveChoices` / `needsPower` / `needsSide`). */
function DriveRows({ layer, patch }: { layer: JaluziLayer | StorLayer | ZebraLayer | DikeyStorLayer; patch: Patcher }) {
  const drive: DriveOptions = layer.options.drive;
  const choices = driveChoices(layer);
  const setDrive = (next: Partial<DriveOptions>) => patch({ drive: next });
  return (
    <>
      {choices.length > 0 && (
        <ChipSection
          title="Çalışma Şekli"
          choices={choices.map((value) => ({ value, label: OPTION_LABELS.drive[value] }))}
          selected={drive.kind}
          onSelect={(value: DriveKind | null) => setDrive({ kind: value })}
        />
      )}
      {needsPower(drive.kind) && (
        <ChipSection
          title="Motor Gücü"
          choices={(['rechargeable', 'electric'] as const).map((value) => ({ value, label: OPTION_LABELS.power[value] }))}
          selected={drive.power}
          onSelect={(value: MotorPower | null) => setDrive({ power: value })}
        />
      )}
      {needsSide(drive.kind) && (
        <ChipSection title="Yön" choices={sideChoices()} selected={drive.side} onSelect={(value: CurtainSide | null) => setDrive({ side: value })} />
      )}
    </>
  );
}

function PliseRows({ win, layer, patch }: { win: Window; layer: PliseLayer; patch: Patcher }) {
  const { kind, frameColor } = layer.options;
  const [colorText, setColorText] = useState(frameColor ?? '');
  // Dışarıdan değişirse (çift eşine yazıldı, geri al) kutu güncel değeri gösterir.
  useEffect(() => setColorText(frameColor ?? ''), [frameColor]);
  // Pencere klavye açıkken kapanırsa odak kaybı olayı gelmeyebilir: bekleyen metin kapanışta yazılır.
  const pending = useRef({ colorText, frameColor, patch });
  pending.current = { colorText, frameColor, patch };
  useEffect(
    () => () => {
      const { colorText: text, frameColor: saved, patch: write } = pending.current;
      const next = normalizeOptionalText(text);
      if (next !== saved) write({ frameColor: next });
    },
    []
  );

  function handleKind(value: PliseKind | null) {
    const next: OptionsPatch = { kind: value };
    const lower = pliseLowerRemovedBy(win.productLayers, layer.id, next);
    // Alt bölme kalkacak ve içinde girilmiş veri varsa önce sorulur; boşsa sessiz (L3/2).
    if (lower !== null && layerHasEnteredData(lower)) {
      Alert.alert('Alt bölme silinsin mi?', 'Alt bölmedeki ölçü, fiyat ve notlar silinir.', [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Sil', style: 'destructive', onPress: () => patch(next) },
      ]);
      return;
    }
    patch(next);
  }

  function commitColor() {
    const next = normalizeOptionalText(colorText);
    if (next !== frameColor) patch({ frameColor: next });
  }

  return (
    <View className="gap-4">
      {layer.pairPart !== null && (
        <AppText variant="subtitle" className="text-[13px] text-text-muted">
          {`${PAIR_PART_LABELS[layer.pairPart]} bölme · tür ve kasa rengi iki bölmede ortaktır`}
        </AppText>
      )}
      <ChipSection
        title="Tür"
        choices={(['screwed', 'adhesive', 'slim', 'double', 'hook', 'portray'] as const).map((value) => ({ value, label: OPTION_LABELS.pliseKind[value] }))}
        selected={kind}
        onSelect={handleKind}
      />
      <View className="gap-1.5">
        <AppText variant="label" className={SECTION_TITLE_CLASS}>
          Kasa Rengi
        </AppText>
        <TextInput
          allowFontScaling={false}
          value={colorText}
          onChangeText={setColorText}
          onEndEditing={commitColor}
          onBlur={commitColor}
          placeholder="ör. Antrasit"
          placeholderTextColor="#8B999B"
          accessibilityLabel="Kasa rengi"
          className="rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text"
          style={{ height: TOUCH.fieldHeight }}
        />
      </View>
    </View>
  );
}

function TulRows({ layer, patch }: { layer: TulLayer; patch: Patcher }) {
  return (
    <ChipSection
      title="Toplama"
      choices={(['left', 'right', 'both'] as const).map((value) => ({ value, label: OPTION_LABELS.gather[value] }))}
      selected={layer.options.gather}
      onSelect={(value: TulGather | null) => patch({ gather: value })}
    />
  );
}

function FonRows({ layer, patch }: { layer: FonLayer; patch: Patcher }) {
  const { color, gather, border, fringe, pompom } = layer.options;
  return (
    <View className="gap-4">
      <ColorDots title="Renk" value={color} onChange={(hex) => patch({ color: hex })} />
      <SwitchRow label="Toplama" on={gather} onToggle={() => patch({ gather: !gather })} />
      <ChipSection title="Bordür" choices={sideChoices()} selected={border} onSelect={(value: CurtainSide | null) => patch({ border: value })} />
      <ChipSection title="Saçak" choices={sideChoices()} selected={fringe} onSelect={(value: CurtainSide | null) => patch({ fringe: value })} />
      <ChipSection title="Bulyon" choices={sideChoices()} selected={pompom} onSelect={(value: CurtainSide | null) => patch({ pompom: value })} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Ortak parçalar

/** Renk daireleri (`FON_COLORS`): fon rengi ve jaluzi kurdele rengi ortak kullanır. Seçili daireye tekrar dokunmak boşaltır. */
function ColorDots({ title, value, onChange }: { title: string; value: string | null; onChange: (hex: string | null) => void }) {
  return (
    <View className="gap-1.5">
      <AppText variant="label" className={SECTION_TITLE_CLASS}>
        {title}
      </AppText>
      <View className="flex-row flex-wrap gap-2.5">
        {FON_COLORS.map((fonColor) => {
          const on = value !== null && value.toUpperCase() === fonColor.hex;
          return (
            <Pressable
              key={fonColor.hex}
              onPress={() => onChange(on ? null : fonColor.hex)}
              accessibilityRole="button"
              accessibilityLabel={fonColor.name}
              accessibilityState={{ selected: on }}
              className={on ? 'items-center justify-center rounded-full border-[3px] border-primary' : 'items-center justify-center rounded-full border-[3px] border-transparent'}
              style={{ width: TOUCH.rowMax, height: TOUCH.rowMax }}
            >
              <View className="rounded-full border border-line-strong" style={{ width: TOUCH.rowMin - 8, height: TOUCH.rowMin - 8, backgroundColor: fonColor.hex }} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function sideChoices(): { value: CurtainSide; label: string }[] {
  return (['left', 'right'] as const).map((value) => ({ value, label: OPTION_LABELS.side[value] }));
}

interface ChipSectionProps<T> {
  title: string;
  choices: readonly { value: T; label: string }[];
  selected: T | null;
  /** Seçili çipe tekrar dokunmak `null` gönderir. */
  onSelect: (value: T | null) => void;
}

function ChipSection<T extends string | boolean>({ title, choices, selected, onSelect }: ChipSectionProps<T>) {
  return (
    <View className="gap-1.5">
      <AppText variant="label" className={SECTION_TITLE_CLASS}>
        {title}
      </AppText>
      <View className="flex-row flex-wrap gap-2">
        {choices.map((choice) => {
          const on = selected === choice.value;
          return (
            <Pressable
              key={String(choice.value)}
              onPress={() => onSelect(on ? null : choice.value)}
              accessibilityRole="button"
              accessibilityLabel={`${title}, ${choice.label}`}
              accessibilityState={{ selected: on }}
              className={
                on
                  ? 'items-center justify-center rounded-[10px] bg-primary px-4'
                  : 'items-center justify-center rounded-[10px] border border-line-soft bg-surface-alt px-4'
              }
              style={{ minHeight: TOUCH.rowMin, minWidth: 72 }}
            >
              <AppText variant="body" className={on ? 'font-sans-bold text-[15px] text-white' : 'font-sans-bold text-[15px] text-text-secondary'}>
                {choice.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function SwitchRow({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }): ReactNode {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      className="flex-row items-center justify-between"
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
