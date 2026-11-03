import type { CurtainSide } from './types';
import type { ProductType } from './productTypes';

/**
 * Ürün seçenekleri (Teslim Revize L4). Saf: RN/Skia import etmez.
 *
 * Seçenek yalnız bilgidir, fiyat üretmez (kural 4); fiyat = miktar × birim fiyat
 * kalır. Motor/otomasyon seçimi ek kalem satırı açar (L6), o da elle fiyatlanır.
 * Seçenek taşıyan tipler: tül, fon, stor, dikey stor, zebra, jaluzi, plise.
 * Güneşlik, rustik, duvar kağıdı ve tül storda seçenek yoktur.
 *
 * Boş seçim `null`dur. Saklama JSON; bozuk ya da eksik veri varsayılana düşer,
 * patlamaz (`parseProductOptions`).
 */

export type DriveKind = 'manual' | 'reducer' | 'automation' | 'motor';
export type MotorPower = 'rechargeable' | 'electric';

export interface DriveOptions {
  kind: DriveKind | null;
  power: MotorPower | null;
  side: CurtainSide | null;
}

export type JaluziMaterial = 'metal' | 'wood' | 'fabric';

export interface JaluziOptions {
  material: JaluziMaterial | null;
  /** Görünen metnin kendisi ("25 mm", "Picasso"); malzemeye bağlı liste `jaluziVariants`. */
  variant: string | null;
  drive: DriveOptions;
  ribbon: boolean;
  zigil: boolean | null;
}

export interface StorOptions {
  drive: DriveOptions;
  slatCount: number;
  laser: boolean;
}

export interface ZebraOptions {
  drive: DriveOptions;
}

export type DikeyStorOpening = 'left' | 'right' | 'center';

export interface DikeyStorOptions {
  opening: DikeyStorOpening | null;
  drive: DriveOptions;
  laser: boolean;
}

export type PliseKind = 'screwed' | 'adhesive' | 'slim' | 'double' | 'hook' | 'portray';

export interface PliseOptions {
  kind: PliseKind | null;
  frameColor: string | null;
}

export type TulGather = 'left' | 'right' | 'both';

export interface TulOptions {
  gather: TulGather | null;
}

export interface FonOptions {
  /** Saklanan hex (`FON_COLORS`); paletteki bir renk. */
  color: string | null;
  gather: boolean;
  border: CurtainSide | null;
  fringe: CurtainSide | null;
  pompom: CurtainSide | null;
}

/** Seçenek taşıyan tipler ve seçenek şekilleri. */
export interface OptionsByType {
  tul: TulOptions;
  fon: FonOptions;
  stor: StorOptions;
  dikey_stor: DikeyStorOptions;
  zebra: ZebraOptions;
  jaluzi: JaluziOptions;
  plise: PliseOptions;
}

export type OptionedType = keyof OptionsByType;

export type ProductOptions = OptionsByType[OptionedType];

const OPTIONED_TYPES: ReadonlySet<string> = new Set<OptionedType>(['tul', 'fon', 'stor', 'dikey_stor', 'zebra', 'jaluzi', 'plise']);

/** Tipin seçeneği var mı (güneşlik, rustik, duvar kağıdı, tül stor: yok). */
export function hasOptions(type: ProductType): type is OptionedType {
  return OPTIONED_TYPES.has(type);
}

export function emptyDrive(): DriveOptions {
  return { kind: null, power: null, side: null };
}

/** Kaydedilmemiş seçeneklerin varsayılanı: hepsi boş / kapalı / 0. */
export function defaultOptions<T extends OptionedType>(type: T): OptionsByType[T];
export function defaultOptions(type: ProductType): ProductOptions | null;
export function defaultOptions(type: ProductType): ProductOptions | null {
  switch (type) {
    case 'tul':
      return { gather: null };
    case 'fon':
      return { color: null, gather: false, border: null, fringe: null, pompom: null };
    case 'stor':
      return { drive: emptyDrive(), slatCount: 0, laser: false };
    case 'dikey_stor':
      return { opening: null, drive: emptyDrive(), laser: false };
    case 'zebra':
      return { drive: emptyDrive() };
    case 'jaluzi':
      return { material: null, variant: null, drive: emptyDrive(), ribbon: false, zigil: null };
    case 'plise':
      return { kind: null, frameColor: null };
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Kural tablosu (L4)

/** Jaluzi malzemesine göre ölçü/tür listesi; `variant` bu metinlerden biridir. */
export function jaluziVariants(material: JaluziMaterial | null): readonly string[] {
  switch (material) {
    case 'metal':
      return ['16 mm', '25 mm', '50 mm'];
    case 'wood':
      return ['16 mm', '25 mm', '50 mm', '65 mm'];
    case 'fabric':
      return ['Fiberglas', 'Picasso', 'Silüet'];
    default:
      return [];
  }
}

/** Seçimlerin görünen adları, tek tabloda (`optionsSummary` ve arayüz buradan okur). */
export const OPTION_LABELS = {
  material: { metal: 'Metal', wood: 'Ahşap', fabric: 'Kumaş' } satisfies Record<JaluziMaterial, string>,
  drive: { manual: 'Manuel', reducer: 'Redüktör', automation: 'Otomasyon', motor: 'Motor' } satisfies Record<DriveKind, string>,
  power: { rechargeable: 'Şarjlı', electric: 'Elektrikli' } satisfies Record<MotorPower, string>,
  side: { left: 'Sol', right: 'Sağ' } satisfies Record<CurtainSide, string>,
  opening: { left: 'Sola', right: 'Sağa', center: 'Ortadan' } satisfies Record<DikeyStorOpening, string>,
  pliseKind: {
    screwed: 'Vidalı',
    adhesive: 'Yapışkanlı',
    slim: 'Slim',
    double: 'Çiftli Sistem',
    hook: 'Kancalı',
    portray: 'Portray',
  } satisfies Record<PliseKind, string>,
  gather: { left: 'Sol', right: 'Sağ', both: 'Sol + Sağ' } satisfies Record<TulGather, string>,
} as const;

// ---------------------------------------------------------------------------
// Saklama: JSON gidiş-dönüş

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function readDrive(value: unknown): DriveOptions {
  const source = isRecord(value) ? value : {};
  return {
    kind: oneOf<DriveKind>(source.kind, ['manual', 'reducer', 'automation', 'motor']),
    power: oneOf<MotorPower>(source.power, ['rechargeable', 'electric']),
    side: oneOf<CurtainSide>(source.side, ['left', 'right']),
  };
}

/** Ham JSON nesnesini tipin şekline getirir; geçersiz alan varsayılana düşer. */
function readOptions(type: OptionedType, source: Record<string, unknown>): ProductOptions {
  switch (type) {
    case 'tul':
      return { gather: oneOf<TulGather>(source.gather, ['left', 'right', 'both']) };
    case 'fon':
      return {
        color: textOrNull(source.color),
        gather: source.gather === true,
        border: oneOf<CurtainSide>(source.border, ['left', 'right']),
        fringe: oneOf<CurtainSide>(source.fringe, ['left', 'right']),
        pompom: oneOf<CurtainSide>(source.pompom, ['left', 'right']),
      };
    case 'stor': {
      const count = source.slatCount;
      return {
        drive: readDrive(source.drive),
        slatCount: typeof count === 'number' && Number.isInteger(count) && count > 0 ? count : 0,
        laser: source.laser === true,
      };
    }
    case 'dikey_stor':
      return { opening: oneOf<DikeyStorOpening>(source.opening, ['left', 'right', 'center']), drive: readDrive(source.drive), laser: source.laser === true };
    case 'zebra':
      return { drive: readDrive(source.drive) };
    case 'jaluzi':
      return {
        material: oneOf<JaluziMaterial>(source.material, ['metal', 'wood', 'fabric']),
        variant: textOrNull(source.variant),
        drive: readDrive(source.drive),
        ribbon: source.ribbon === true,
        zigil: typeof source.zigil === 'boolean' ? source.zigil : null,
      };
    case 'plise':
      return {
        kind: oneOf<PliseKind>(source.kind, ['screwed', 'adhesive', 'slim', 'double', 'hook', 'portray']),
        frameColor: textOrNull(source.frameColor),
      };
  }
}

/**
 * Saklanan metinden seçenekleri okur. `null` metin (kaydedilmemiş), bozuk JSON,
 * dizi/ilkel değer ya da eksik alan varsayılana düşer. Seçeneği olmayan tipte
 * `null` döner. Sonuç `normalizeOptions`ten geçmiş değildir (geçerlilik denetimi
 * oradadır); `parseProductOptions` onu da uygular.
 */
export function parseProductOptions<T extends OptionedType>(type: T, text: string | null): OptionsByType[T];
export function parseProductOptions(type: ProductType, text: string | null): ProductOptions | null;
export function parseProductOptions(type: ProductType, text: string | null): ProductOptions | null {
  if (!hasOptions(type)) return null;
  if (text === null) return defaultOptions(type);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return defaultOptions(type);
  }
  if (!isRecord(parsed)) return defaultOptions(type);
  return normalizeOptions(type, readOptions(type, parsed));
}

/**
 * Seçenekleri saklanacak metne çevirir. Varsayılana eşitse `null` (satır
 * temiz kalır, göç eden eski satırlarla aynı); anahtar sırası sabittir, böylece
 * aynı seçenek hep aynı metni verir (persist farkı `===` karşılaştırır).
 */
export function serializeProductOptions(type: ProductType, options: ProductOptions | null | undefined): string | null {
  if (!hasOptions(type) || options === null || options === undefined) return null;
  const ordered = readOptions(type, options as unknown as Record<string, unknown>);
  const text = JSON.stringify(ordered);
  return text === JSON.stringify(defaultOptions(type)) ? null : text;
}

// ---------------------------------------------------------------------------
// Geçerlilik: üst seçime bağlı alt seçimler (L4 devamı, `normalizeOptions`)

/** Güç gerektiren çalışma şekli (motor, otomasyon). */
export function needsPower(kind: DriveKind | null): boolean {
  return kind === 'automation' || kind === 'motor';
}

/** Yön gerektiren çalışma şekli (redüktör, otomasyon, motor). */
export function needsSide(kind: DriveKind | null): boolean {
  return kind === 'reducer' || kind === 'automation' || kind === 'motor';
}

/**
 * Tipin (ve jaluzide malzemenin) çalışma şekli seçenekleri. Jaluzi: metal ya da
 * malzemesiz `[]`; ahşap manuel/redüktör/otomasyon/motor; kumaş redüktör/
 * otomasyon/motor. Stor, zebra, dikey stor: manuel, motor. Diğer tipler `[]`.
 */
export function driveChoices(layer: { type: ProductType; options?: unknown }): readonly DriveKind[] {
  switch (layer.type) {
    case 'jaluzi': {
      const material = (layer.options as JaluziOptions | undefined)?.material ?? null;
      if (material === 'wood') return ['manual', 'reducer', 'automation', 'motor'];
      if (material === 'fabric') return ['reducer', 'automation', 'motor'];
      return [];
    }
    case 'stor':
    case 'zebra':
    case 'dikey_stor':
      return ['manual', 'motor'];
    default:
      return [];
  }
}

function normalizeDrive(drive: DriveOptions, choices: readonly DriveKind[]): DriveOptions {
  const kind = drive.kind !== null && choices.includes(drive.kind) ? drive.kind : null;
  return {
    kind,
    power: needsPower(kind) ? drive.power : null,
    side: needsSide(kind) ? drive.side : null,
  };
}

/**
 * Geçersiz alt seçimleri temizler: malzemeye uymayan tür/çalışma şekli, çalışma
 * şekline uymayan güç ve yön. Saklı değerleri başka bir şeye çevirmez, yalnız
 * `null`lar; aynı içerik için aynı nesneyi döndürmeyi garanti etmez.
 */
export function normalizeOptions<T extends OptionedType>(type: T, options: OptionsByType[T]): OptionsByType[T];
export function normalizeOptions(type: OptionedType, options: ProductOptions): ProductOptions {
  switch (type) {
    case 'jaluzi': {
      const source = options as JaluziOptions;
      const material = source.material;
      const variant = source.variant !== null && jaluziVariants(material).includes(source.variant) ? source.variant : null;
      return {
        ...source,
        variant,
        drive: normalizeDrive(source.drive, driveChoices({ type: 'jaluzi', options: source })),
      } satisfies JaluziOptions;
    }
    case 'stor':
    case 'zebra':
    case 'dikey_stor': {
      const source = options as StorOptions | ZebraOptions | DikeyStorOptions;
      return { ...source, drive: normalizeDrive(source.drive, driveChoices({ type })) };
    }
    default:
      return options;
  }
}
