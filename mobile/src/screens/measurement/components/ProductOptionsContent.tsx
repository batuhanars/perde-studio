import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';

import { ColorPickerModal } from '../../../components/shared/ColorPickerModal';
import { AppText } from '../../../components/ui/AppText';
import { layerHasEnteredData, pliseLowerRemovedBy } from '../../../domain/layerOptions';
import { PAIR_PART_LABELS } from '../../../domain/product';
import {
  driveChipSelected,
  driveChipTap,
  driveChoices,
  driveSideTitle,
  needsPower,
  needsSide,
  OPTION_LABELS,
  trimSwitchOn,
  type DikeyStorOpening,
  type DriveKind,
  type DriveOptions,
  type MotorPower,
  type OptionsPatch,
  type PliseKind,
  type PlisePane,
  type TulGather,
} from '../../../domain/productOptions';
import { productTypeLabel } from '../../../domain/productTypes';
import type { CurtainSide, DikeyStorLayer, FonLayer, GuneslikLayer, JaluziLayer, PliseLayer, ProductLayer, StorLayer, TulLayer, TulStorLayer, Window, ZebraLayer } from '../../../domain/types';
import { normalizeOptionalText } from '../../../lib/text';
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
 * Satırlar tipe göre: jaluzi (çalışma şekli, yön, kurdele, kurdele rengi, zıgıl; malzeme ve ölçü katalogda, Revize Q), stor (çalışma
 * şekli, çıta, lazer), zebra (çalışma şekli), dikey stor (açılma, çalışma şekli, lazer), plise (tür, kasa
 * rengi), tül (toplama), fon (renk, toplama, bordür/saçak/bulyon). Seçenek kuralları `productOptions`te.
 */
export function ProductOptionsContent({ win, layer }: ProductOptionsContentProps) {
  const setLayerOptions = useMeasurementStore((state) => state.setLayerOptions);
  const setLayerChainSide = useMeasurementStore((state) => state.setLayerChainSide);
  const patch = (next: OptionsPatch) => setLayerOptions(win.id, layer.id, next);
  const onChainSide = (side: CurtainSide | null) => setLayerChainSide(win.id, layer.id, side);

  switch (layer.type) {
    case 'jaluzi':
      return <JaluziRows layer={layer} patch={patch} onChainSide={onChainSide} />;
    case 'stor':
      return <StorRows layer={layer} patch={patch} onChainSide={onChainSide} />;
    case 'zebra':
      return <ZebraRows layer={layer} patch={patch} onChainSide={onChainSide} />;
    case 'dikey_stor':
      return <DikeyStorRows layer={layer} patch={patch} onChainSide={onChainSide} />;
    case 'tul_stor':
      return <TulStorRows layer={layer} patch={patch} onChainSide={onChainSide} />;
    case 'plise':
      return <PliseRows win={win} layer={layer} patch={patch} />;
    case 'tul':
      return <TulRows layer={layer} patch={patch} />;
    case 'guneslik':
      return <GuneslikRows layer={layer} patch={patch} />;
    case 'fon':
      return <FonRows layer={layer} patch={patch} />;
    default:
      return null;
  }
}

type Patcher = (next: OptionsPatch) => void;

/** Plise cam çipleri (Revize AB/5): Tam `null` yazar; seçili çipe yeniden dokunmak `null` verir, yani Tam kalır / Tam'a döner. */
const PANE_CHOICES: { value: 'full' | PlisePane; label: string }[] = [
  { value: 'full', label: 'Tam' },
  { value: 'upper', label: OPTION_LABELS.pane.upper },
  { value: 'lower', label: OPTION_LABELS.pane.lower },
];

// ---------------------------------------------------------------------------
// Tipe göre satırlar

type ChainSetter = (side: CurtainSide | null) => void;

function JaluziRows({ layer, patch, onChainSide }: { layer: JaluziLayer; patch: Patcher; onChainSide: ChainSetter }) {
  const { ribbon, ribbonColor, zigil } = layer.options;
  return (
    <View className="gap-4">
      <LayerColorRow layer={layer} patch={patch} />
      <DriveRows layer={layer} patch={patch} onChainSide={onChainSide} />
      <SwitchRow label="Kurdele" on={ribbon} onToggle={() => patch({ ribbon: !ribbon })} />
      {ribbon && <ColorPickRow title="Kurdele Rengi" value={ribbonColor} onChange={(hex) => patch({ ribbonColor: hex })} />}
      <SwitchRow label="Zıgıl" on={zigil === true} onToggle={() => patch({ zigil: zigil === true ? null : true })} />
    </View>
  );
}

function StorRows({ layer, patch, onChainSide }: { layer: StorLayer; patch: Patcher; onChainSide: ChainSetter }) {
  const { slatCount, laser, jumboFrame } = layer.options;
  return (
    <View className="gap-4">
      <LayerColorRow layer={layer} patch={patch} />
      <DriveRows layer={layer} patch={patch} onChainSide={onChainSide} />
      <JumboFrameSection value={jumboFrame} patch={patch} />
      <View className="gap-1.5">
        <AppText variant="label" className={SECTION_TITLE_CLASS}>
          Çıta Adedi
        </AppText>
        <View className="flex-row items-center justify-between">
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

function ZebraRows({ layer, patch, onChainSide }: { layer: ZebraLayer; patch: Patcher; onChainSide: ChainSetter }) {
  return (
    <View className="gap-4">
      <LayerColorRow layer={layer} patch={patch} />
      <DriveRows layer={layer} patch={patch} onChainSide={onChainSide} />
      <JumboFrameSection value={layer.options.jumboFrame} patch={patch} />
    </View>
  );
}

function JumboFrameSection({ value, patch }: { value: boolean | null; patch: Patcher }) {
  return <SwitchRow label="Jumbo Kasa" on={value === true} onToggle={() => patch({ jumboFrame: value === true ? null : true })} />;
}

function DikeyStorRows({ layer, patch, onChainSide }: { layer: DikeyStorLayer; patch: Patcher; onChainSide: ChainSetter }) {
  const { opening, laser } = layer.options;
  return (
    <View className="gap-4">
      <LayerColorRow layer={layer} patch={patch} />
      <ChipSection
        title="Açılma"
        choices={(['left', 'right', 'center'] as const).map((value) => ({ value, label: OPTION_LABELS.opening[value] }))}
        selected={opening}
        onSelect={(value: DikeyStorOpening | null) => patch({ opening: value })}
      />
      <DriveRows layer={layer} patch={patch} onChainSide={onChainSide} />
      <SwitchRow label="Lazer Kesim" on={laser} onToggle={() => patch({ laser: !laser })} />
    </View>
  );
}

/** Çalışma şekli → yön: üst seçim yapılınca alt satır belirir (kural `driveChipChoices` / `needsSide`); "Manuel" çip değil, hiçbiri seçili değilse manuel (Teslim Revize AH); motor seçiliyken "Motor Tipi" (Revize U1) çalışma şeklinin altında, yönden önce çıkar. */
function DriveRows({ layer, patch, onChainSide }: { layer: JaluziLayer | StorLayer | ZebraLayer | DikeyStorLayer | TulStorLayer; patch: Patcher; onChainSide: (side: CurtainSide | null) => void }) {
  const drive: DriveOptions = layer.options.drive;
  const choices = driveChoices(layer);
  const setDrive = (next: Partial<DriveOptions>) => patch({ drive: next });
  // Yön satırı (Revize T2): manuel/seçilmemiş "Zincir Yönü" `chain_side`a, redüktör/motor `drive.side`a yazar.
  const chainMode = !needsSide(drive.kind);
  return (
    <>
      {choices.length > 0 && (
        <ChipSection
          title="Çalışma Şekli"
          choices={choices.map((value) => ({ value, label: OPTION_LABELS.drive[value] }))}
          selected={driveChipSelected(drive.kind)}
          onSelect={(value: DriveKind | null) => {
            // ChipSection seçili çipe dokunulunca `null` yollar; hangi çipe dokunulduğu seçili olandır.
            const next = driveChipTap(drive.kind, value ?? driveChipSelected(drive.kind));
            if (next !== null) setDrive({ kind: next });
          }}
        />
      )}
      {needsPower(drive.kind) && (
        <ChipSection
          title="Motor Tipi"
          choices={(['rechargeable', 'electric', 'automation'] as const).map((value) => ({ value, label: OPTION_LABELS.power[value] }))}
          selected={drive.power}
          onSelect={(value: MotorPower | null) => setDrive({ power: value })}
        />
      )}
      {chainMode ? (
        <ChipSection
          title={driveSideTitle(drive.kind)}
          choices={sideChoices()}
          selected={layer.chainSide}
          onSelect={onChainSide}
        />
      ) : (
        <ChipSection title={driveSideTitle(drive.kind)} choices={sideChoices()} selected={drive.side} onSelect={(value: CurtainSide | null) => setDrive({ side: value })} />
      )}
    </>
  );
}

/** Tül stor (Revize AE): çalışma şekli ve yön TEK ayar, başlangıç bölmesinde saklanır. */
function TulStorRows({ layer, patch, onChainSide }: { layer: TulStorLayer; patch: Patcher; onChainSide: ChainSetter }) {
  return (
    <View className="gap-4">
      <LayerColorRow layer={layer} patch={patch} />
      <DriveRows layer={layer} patch={patch} onChainSide={onChainSide} />
    </View>
  );
}

function PliseRows({ win, layer, patch }: { win: Window; layer: PliseLayer; patch: Patcher }) {
  const { kind, frameColor, pane } = layer.options;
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
      <LayerColorRow layer={layer} patch={patch} />
      {layer.pairPart !== null && (
        <AppText variant="subtitle" className="text-[13px] text-text-muted">
          {`${PAIR_PART_LABELS[layer.pairPart]} bölme · tür, renk ve kasa rengi iki bölmede ortaktır`}
        </AppText>
      )}
      {kind !== 'double' && (
        <ChipSection
          title="Cam"
          choices={PANE_CHOICES}
          selected={pane ?? 'full'}
          onSelect={(value: 'full' | PlisePane | null) => patch({ pane: value === 'upper' || value === 'lower' ? value : null })}
        />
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
          autoCapitalize="words"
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
    <View className="gap-4">
      <LayerColorRow layer={layer} patch={patch} />
      <ChipSection
        title="Toplama"
        choices={(['left', 'right', 'both'] as const).map((value) => ({ value, label: OPTION_LABELS.gather[value] }))}
        selected={layer.options.gather}
        onSelect={(value: TulGather | null) => patch({ gather: value })}
      />
    </View>
  );
}

/** Güneşlik (Revize AQ): tek seçenek perde rengi. */
function GuneslikRows({ layer, patch }: { layer: GuneslikLayer; patch: Patcher }) {
  return (
    <View className="gap-4">
      <LayerColorRow layer={layer} patch={patch} />
    </View>
  );
}

function FonRows({ layer, patch }: { layer: FonLayer; patch: Patcher }) {
  const { gather, border, fringe, pompom } = layer.options;
  return (
    <View className="gap-4">
      <LayerColorRow layer={layer} patch={patch} />
      <SwitchRow label="Toplama" on={gather} onToggle={() => patch({ gather: !gather })} />
      <TrimSideRow label="Bordür" value={border} onChange={(side) => patch({ border: side })} />
      <TrimSideRow label="Saçak" value={fringe} onChange={(side) => patch({ fringe: side })} />
      <TrimSideRow label="Bulyon" value={pompom} onChange={(side) => patch({ pompom: side })} />
    </View>
  );
}

/**
 * Fon süsü (Bordür, Saçak, Bulyon; Teslim Revize AI): anahtar + açılınca altında `Yön` çipleri (Sol, Sağ). Hazır yön yok:
 * anahtar açılıp yön seçilene kadar veri yazılmaz (anahtarın "açık" hali satır içi yerel durum). Yön seçilince yazılır,
 * çizim ve kalem o anda doğar. Yön seçilmeden kapanırsa süs eklenmemiş olur. Kayıtlı yönlü süs açık görünür. Seçili
 * yöne yeniden dokunmak yönü silmez; kapatma anahtarladır (`null` yazar, kalem `syncOptionAddons` ile silinir).
 */
function TrimSideRow({ label, value, onChange }: { label: string; value: CurtainSide | null; onChange: (side: CurtainSide | null) => void }) {
  const [pending, setPending] = useState(false);
  const on = trimSwitchOn(value, pending);
  function toggle() {
    if (on) {
      setPending(false);
      if (value !== null) onChange(null);
    } else {
      setPending(true);
    }
  }
  return (
    <View className="gap-1.5">
      <SwitchRow label={label} on={on} onToggle={toggle} />
      {on && (
        <ChipSection
          title="Yön"
          choices={sideChoices()}
          selected={value}
          onSelect={(side: CurtainSide | null) => {
            if (side !== null) onChange(side);
          }}
        />
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Ortak parçalar

/** Perde rengi satırı (fon Teslim Revize AI, diğer perdeler AQ): her tipin seçenek bloğunun en üstü; pencere başlığı "<Ad> Rengi". */
function LayerColorRow({ layer, patch }: { layer: Extract<ProductLayer, { options: { color: string | null } }>; patch: Patcher }) {
  return <ColorPickRow title="Renk" dialogTitle={`${productTypeLabel(layer.type)} Rengi`} value={layer.options.color} onChange={(hex) => patch({ color: hex })} />;
}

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
