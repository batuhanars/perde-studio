import { layerHasEnteredData, pliseLowerRemovedBy } from './layerOptions';
import { PAIR_PART_LABELS } from './product';
import {
  driveChipSelected,
  driveChipTap,
  driveChoices,
  driveSideTitle,
  needsPower,
  needsSide,
  OPTION_LABELS,
  SLAT_COLORS,
  slatColorHex,
  type DikeyStorOpening,
  type DriveKind,
  type DriveOptions,
  type MotorPower,
  type OptionsPatch,
  type PliseKind,
  type PlisePane,
  type SlatColor,
  type TulGather,
} from './productOptions';
import { productTypeLabel } from './productTypes';
import type {
  CurtainSide,
  DikeyStorLayer,
  FonLayer,
  GuneslikLayer,
  JaluziLayer,
  KatlamaLayer,
  PliseLayer,
  ProductLayer,
  StorLayer,
  TulLayer,
  TulStorLayer,
  Window,
  ZebraLayer,
} from './types';
import { normalizeHex } from '../lib/hexColor';
import { normalizeOptionalText } from '../lib/text';

/**
 * Ürün Seçenekleri formunun SATIR MODELİ (Web D4a2: tablet `ProductOptionsContent.tsx`teki tipe göre satır listesi
 * taşındı). Hangi ürün türünde hangi satır görünür, çipler ve anahtarlar neyi yazar burada tek yerde durur; tablet ve
 * panel aynı modeli çizer, kural yazmaz. Saf: arayüz, store ve katalog bağımlılığı yok.
 *
 * Her etkileşim bir `OptionsAction` verir: seçenek yaması ya da zincir yönü. Çip/anahtar eylemleri dokunuşun sonucunu
 * HAZIR taşır (seçili çipe yeniden dokunmak `null` yazar, çalışma şekli çipi `driveChipTap` kuralına uyar).
 */

/** Bir etkileşimin yazacağı şey: `setLayerOptions` yaması ya da `setLayerChainSide`. */
export type OptionsAction = { kind: 'patch'; patch: OptionsPatch } | { kind: 'chainSide'; side: CurtainSide | null };

/** Eylemi atlatan onay sorusu (çiftli pliseden alt bölme kalkarken, girilmiş veri varsa). */
export interface OptionsConfirm {
  title: string;
  message: string;
  confirmLabel: string;
}

export interface ChipChoice {
  key: string;
  label: string;
  selected: boolean;
  /** Renk çipinde etiketin yanındaki örnek (hex); renk çipi değilse ya da renk belli değilse yok. */
  swatch?: string;
  /** Dokunuşun yazacağı; `null` = değişiklik yok (zaten seçili Manuel çipi). */
  action: OptionsAction | null;
  confirm: OptionsConfirm | null;
}

export type OptionsRow =
  | { kind: 'color'; title: string; dialogTitle: string; value: string | null; set: (hex: string | null) => OptionsAction }
  | { kind: 'chips'; title: string; choices: ChipChoice[] }
  | { kind: 'switch'; label: string; on: boolean; action: OptionsAction }
  | {
      kind: 'stepper';
      title: string;
      value: number;
      decrease: OptionsAction | null;
      increase: OptionsAction;
      decreaseLabel: string;
      increaseLabel: string;
    }
  /** Fon süsü (Bordür, Saçak, Bulyon): anahtar + açılınca Yön çipleri. Hazır yön yok; anahtar açılıp yön seçilene kadar veri yazılmaz. */
  | { kind: 'trim'; label: string; value: CurtainSide | null; sides: readonly { side: CurtainSide; label: string }[]; set: (side: CurtainSide | null) => OptionsAction }
  | { kind: 'text'; title: string; value: string; placeholder: string; accessibilityLabel: string; set: (text: string) => OptionsAction | null }
  | { kind: 'info'; text: string };

const patchAction = (patch: OptionsPatch): OptionsAction => ({ kind: 'patch', patch });

const SIDE_CHOICES = (['left', 'right'] as const).map((side) => ({ side, label: OPTION_LABELS.side[side] }));

/** Çip seçimi: seçili çipe yeniden dokunmak `null` yazar (ChipSection kuralı). */
function chips<T extends string>(
  title: string,
  values: readonly { value: T; label: string; swatch?: string }[],
  selected: T | null,
  build: (value: T | null) => OptionsAction | null,
  confirmFor?: (value: T | null) => OptionsConfirm | null
): OptionsRow {
  return {
    kind: 'chips',
    title,
    choices: values.map(({ value, label, swatch }) => {
      const on = selected === value;
      const next = on ? null : value;
      return { key: value, label, selected: on, ...(swatch === undefined ? {} : { swatch }), action: build(next), confirm: confirmFor?.(next) ?? null };
    }),
  };
}

function colorRow(layer: Extract<ProductLayer, { options: { color: string | null } }>): OptionsRow {
  return {
    kind: 'color',
    title: 'Renk',
    dialogTitle: `${productTypeLabel(layer.type)} Rengi`,
    value: layer.options.color,
    set: (hex) => patchAction({ color: hex }),
  };
}

function switchRow(label: string, on: boolean, patch: OptionsPatch): OptionsRow {
  return { kind: 'switch', label, on, action: patchAction(patch) };
}

/** Çalışma şekli → yön: üst seçim yapılınca alt satır belirir; "Manuel" çip, hiçbiri seçili değilse manuel (Teslim Revize AH); motor seçiliyken "Motor Tipi" (Revize U1) yönden önce. */
function driveRows(layer: JaluziLayer | StorLayer | ZebraLayer | DikeyStorLayer | TulStorLayer | KatlamaLayer): OptionsRow[] {
  const drive: DriveOptions = layer.options.drive;
  const rows: OptionsRow[] = [];
  const choices = driveChoices(layer);
  if (choices.length > 0) {
    const selected = driveChipSelected(drive.kind);
    rows.push({
      kind: 'chips',
      title: 'Çalışma Şekli',
      choices: choices.map((value: DriveKind) => {
        const next = driveChipTap(drive.kind, value);
        return {
          key: value,
          label: OPTION_LABELS.drive[value],
          selected: selected === value,
          action: next === null ? null : patchAction({ drive: { kind: next } }),
          confirm: null,
        };
      }),
    });
  }
  if (needsPower(drive.kind)) {
    rows.push(
      chips(
        'Motor Tipi',
        (['rechargeable', 'electric', 'automation'] as const).map((value) => ({ value, label: OPTION_LABELS.power[value] })),
        drive.power,
        (value: MotorPower | null) => patchAction({ drive: { power: value } })
      )
    );
  }
  // Yön satırı (Revize T2): manuel/seçilmemiş "Zincir Yönü" `chain_side`a, redüktör/motor `drive.side`a yazar.
  const chainMode = !needsSide(drive.kind);
  rows.push(
    chips(
      driveSideTitle(drive.kind),
      SIDE_CHOICES.map(({ side, label }) => ({ value: side, label })),
      chainMode ? layer.chainSide : drive.side,
      (value: CurtainSide | null) => (chainMode ? { kind: 'chainSide', side: value } : patchAction({ drive: { side: value } }))
    )
  );
  return rows;
}

const PANE_CHOICES: { value: 'full' | PlisePane; label: string }[] = [
  { value: 'full', label: 'Tam' },
  { value: 'upper', label: OPTION_LABELS.pane.upper },
  { value: 'lower', label: OPTION_LABELS.pane.lower },
];

function pliseRows(win: Pick<Window, 'productLayers'>, layer: PliseLayer): OptionsRow[] {
  const { kind, frameColor, pane } = layer.options;
  const rows: OptionsRow[] = [colorRow(layer)];
  if (layer.pairPart !== null) {
    rows.push({ kind: 'info', text: `${PAIR_PART_LABELS[layer.pairPart]} bölme · tür, renk ve kasa rengi iki bölmede ortaktır` });
  }
  if (kind !== 'double') {
    // Cam çipleri (Revize AB/5): Tam `null` yazar; seçili çipe yeniden dokunmak Tam'a döner.
    const selectedPane: 'full' | PlisePane = pane ?? 'full';
    rows.push({
      kind: 'chips',
      title: 'Cam',
      choices: PANE_CHOICES.map(({ value, label }) => {
        const next = selectedPane === value ? null : value;
        return {
          key: value,
          label,
          selected: selectedPane === value,
          action: patchAction({ pane: next === 'upper' || next === 'lower' ? next : null }),
          confirm: null,
        };
      }),
    });
  }
  rows.push(
    chips(
      'Tür',
      (['screwed', 'adhesive', 'slim', 'double', 'hook', 'portray'] as const).map((value) => ({ value, label: OPTION_LABELS.pliseKind[value] })),
      kind,
      (value: PliseKind | null) => patchAction({ kind: value }),
      (value: PliseKind | null) => {
        // Alt bölme kalkacak ve içinde girilmiş veri varsa önce sorulur; boşsa sessiz (L3/2).
        const lower = pliseLowerRemovedBy(win.productLayers, layer.id, { kind: value });
        return lower !== null && layerHasEnteredData(lower)
          ? { title: 'Alt bölme silinsin mi?', message: 'Alt bölmedeki ölçü, fiyat ve notlar silinir.', confirmLabel: 'Sil' }
          : null;
      }
    )
  );
  rows.push({
    kind: 'text',
    title: 'Kasa Rengi',
    value: frameColor ?? '',
    placeholder: 'ör. Antrasit',
    accessibilityLabel: 'Kasa rengi',
    set: (text) => {
      const next = normalizeOptionalText(text);
      return next === frameColor ? null : patchAction({ frameColor: next });
    },
  });
  return rows;
}

function trimRow(label: string, value: CurtainSide | null, key: 'border' | 'fringe' | 'pompom'): OptionsRow {
  return { kind: 'trim', label, value, sides: SIDE_CHOICES, set: (side) => patchAction({ [key]: side } as OptionsPatch) };
}

/** Çıta rengi satırları (Teslim AY3): yalnız çıta adedi > 0 iken; 'Diğer'de renk seçici satırı da gelir (Teslim BP2). */
function slatColorRows(slatCount: number, slatColor: SlatColor | null, slatColorOther: string | null): OptionsRow[] {
  if (slatCount <= 0) return [];
  const colorChips = chips(
    'Çıta Rengi',
    SLAT_COLORS.map((value) => ({ value, label: OPTION_LABELS.slatColor[value], swatch: slatColorHex(value, slatColorOther) ?? undefined })),
    slatColor,
    (value: SlatColor | null) => patchAction({ slatColor: value, slatColorOther: value === 'other' ? slatColorOther : null })
  );
  if (slatColor !== 'other') return [colorChips];
  const hex = normalizeHex(slatColorOther);
  const picker: OptionsRow = {
    kind: 'color',
    title: 'Çıta Rengi (Diğer)',
    dialogTitle: 'Çıta Rengi',
    value: hex,
    set: (next) => patchAction({ slatColorOther: next }),
  };
  // Eski kayıtta elle yazılmış ad (ör. "Ceviz"): renk seçilene kadar durur ve belgelere basılır.
  const writtenName = hex === null && slatColorOther !== null ? normalizeOptionalText(slatColorOther) : null;
  return writtenName === null ? [colorChips, picker] : [colorChips, picker, { kind: 'info', text: `Yazılı renk: ${writtenName}` }];
}

/** Seçenek formunun satırları; seçeneği olmayan türde (rustik, duvar kağıdı) boş. */
export function optionsFormRows(win: Pick<Window, 'productLayers'>, layer: ProductLayer): OptionsRow[] {
  switch (layer.type) {
    case 'jaluzi': {
      const { ribbon, ribbonColor, zigil } = (layer as JaluziLayer).options;
      const rows: OptionsRow[] = [colorRow(layer), ...driveRows(layer), switchRow('Kurdele', ribbon, { ribbon: !ribbon })];
      if (ribbon) {
        rows.push({ kind: 'color', title: 'Kurdele Rengi', dialogTitle: 'Kurdele Rengi', value: ribbonColor, set: (hex) => patchAction({ ribbonColor: hex }) });
      }
      rows.push(switchRow('Zıgıl', zigil === true, { zigil: zigil === true ? null : true }));
      return rows;
    }
    case 'stor': {
      const { slatCount, laser, jumboFrame, slatColor, slatColorOther } = (layer as StorLayer).options;
      return [
        colorRow(layer),
        ...driveRows(layer),
        switchRow('Jumbo Kasa', jumboFrame === true, { jumboFrame: jumboFrame === true ? null : true }),
        {
          kind: 'stepper',
          title: 'Çıta Adedi',
          value: slatCount,
          decrease: slatCount <= 0 ? null : patchAction({ slatCount: Math.max(slatCount - 1, 0) }),
          increase: patchAction({ slatCount: slatCount + 1 }),
          decreaseLabel: 'Çıtayı azalt',
          increaseLabel: 'Çıtayı artır',
        },
        ...slatColorRows(slatCount, slatColor, slatColorOther),
        switchRow('Lazer Kesim', laser, { laser: !laser }),
      ];
    }
    case 'zebra': {
      const { jumboFrame } = (layer as ZebraLayer).options;
      return [colorRow(layer), ...driveRows(layer), switchRow('Jumbo Kasa', jumboFrame === true, { jumboFrame: jumboFrame === true ? null : true })];
    }
    case 'dikey_stor': {
      const { opening, laser } = (layer as DikeyStorLayer).options;
      return [
        colorRow(layer),
        chips(
          'Açılma',
          (['left', 'right', 'center'] as const).map((value) => ({ value, label: OPTION_LABELS.opening[value] })),
          opening,
          (value: DikeyStorOpening | null) => patchAction({ opening: value })
        ),
        ...driveRows(layer),
        switchRow('Lazer Kesim', laser, { laser: !laser }),
      ];
    }
    case 'tul_stor':
      // Tül stor (Revize AE): çalışma şekli ve yön TEK ayar, başlangıç bölmesinde saklanır.
      return [colorRow(layer), ...driveRows(layer)];
    case 'katlama':
      return [colorRow(layer), ...driveRows(layer)];
    case 'plise':
      return pliseRows(win, layer);
    case 'tul':
      return [
        colorRow(layer as TulLayer),
        chips(
          'Toplama',
          (['left', 'right', 'both'] as const).map((value) => ({ value, label: OPTION_LABELS.gather[value] })),
          (layer as TulLayer).options.gather,
          (value: TulGather | null) => patchAction({ gather: value })
        ),
      ];
    case 'guneslik':
      // Güneşlik (Revize AQ): tek seçenek perde rengi.
      return [colorRow(layer as GuneslikLayer)];
    case 'fon': {
      const { gather, border, fringe, pompom } = (layer as FonLayer).options;
      return [
        colorRow(layer as FonLayer),
        switchRow('Toplama', gather, { gather: !gather }),
        trimRow('Bordür', border, 'border'),
        trimRow('Saçak', fringe, 'fringe'),
        trimRow('Bulyon', pompom, 'pompom'),
      ];
    }
    default:
      return [];
  }
}
