import { normalizeHex } from '../lib/hexColor';
import { normalizeOptionalText } from '../lib/text';
import type { ProductType } from './productTypes';
import type { CurtainSide, ProductLayer } from './types';

/**
 * Ürün seçenekleri (Teslim Revize L4). Saf: RN/Skia import etmez.
 *
 * Seçenek yalnız bilgidir, fiyat üretmez (kural 4); fiyat = miktar × birim fiyat
 * kalır. Motor/otomasyon seçimi ek kalem satırı açar (L6), o da elle fiyatlanır.
 * Seçenek taşıyan tipler: tül, güneşlik, fon, stor, dikey stor, zebra, tül stor, jaluzi, plise, katlama.
 * Rustik ve duvar kağıdında seçenek yoktur. Perde rengi (`color`, Teslim Revize AQ) güneşlikte tek seçenektir.
 *
 * Boş seçim `null`dur. Saklama JSON; bozuk ya da eksik veri varsayılana düşer,
 * patlamaz (`parseProductOptions`).
 */

export type DriveKind = 'manual' | 'reducer' | 'motor';
/** Motor tipi (Revize U1): otomasyon ayrı çalışma şekli değil, motorun alt seçeneği. */
export type MotorPower = 'rechargeable' | 'electric' | 'automation';

export interface DriveOptions {
  kind: DriveKind | null;
  power: MotorPower | null;
  side: CurtainSide | null;
}

export type JaluziMaterial = 'metal' | 'wood' | 'fabric';

export interface JaluziOptions {
  /** Perde rengi (Revize AQ): saklanan hex; yalnız çizimde görünür, metne girmez. */
  color: string | null;
  /** Yalnız eski kayıtlar; yeni giriş katalogda (Revize Q). */
  material: JaluziMaterial | null;
  /** Yalnız eski kayıtlar; yeni giriş katalogda (Revize Q). Görünen metnin kendisi ("25 mm", "Picasso"); malzemeye bağlı liste `jaluziVariants`. */
  variant: string | null;
  drive: DriveOptions;
  ribbon: boolean;
  /** Kurdele rengi (N2): saklanan hex (serbest renk seçici); yalnız kurdele açıkken anlamlı (kapanınca `null`). */
  ribbonColor: string | null;
  zigil: boolean | null;
}

/** Stor çıta rengi (Teslim AY3): perdecinin listesi + `other` (rengi `slatColorOther`te). */
export type SlatColor = 'white' | 'cream' | 'black' | 'gold' | 'gray' | 'anthracite' | 'other';

export interface StorOptions {
  /** Perde rengi (Revize AQ): saklanan hex; yalnız çizimde görünür, metne girmez. */
  color: string | null;
  drive: DriveOptions;
  /** Jumbo kasa (Revize AD): `null` = seçilmedi, eski kayıtlar böyle okunur. Fiyat üretmez. */
  jumboFrame: boolean | null;
  slatCount: number;
  /** Çıta rengi (Teslim AY3): `null` = seçilmedi; yalnız çıta adedi > 0 iken görünür ve metne girer. Fiyat üretmez. */
  slatColor: SlatColor | null;
  /** Yalnız `slatColor === 'other'` iken anlamlı: renk seçiciden gelen hex (Teslim BP2); eski kayıtlarda elle yazılmış renk adı. */
  slatColorOther: string | null;
  laser: boolean;
}

export interface ZebraOptions {
  /** Perde rengi (Revize AQ). */
  color: string | null;
  drive: DriveOptions;
  /** Jumbo kasa (Revize AD): `null` = seçilmedi. Fiyat üretmez. */
  jumboFrame: boolean | null;
}

/**
 * Tül stor (Revize AE): çalışma şekli ve yön TEKtir, çiftin başlangıç bölmesinde (`pairPart: 'tul'`) saklanır;
 * stor bölmesi bunları okumaz. Yön: manuelde `chain_side`, motorda `drive.side`.
 */
export interface TulStorOptions {
  /** Perde rengi (Revize AQ): TEK, başlangıç bölmesinde saklanır; stor bölmesi de onu okur (`productLayerGeometry`). */
  color: string | null;
  drive: DriveOptions;
}

/** Katlama perde (Teslim Revize BM): yalnız perde rengi, çalışma şekli ve yön. */
export interface KatlamaOptions {
  color: string | null;
  drive: DriveOptions;
}

export type DikeyStorOpening = 'left' | 'right' | 'center';

export interface DikeyStorOptions {
  /** Perde rengi (Revize AQ). */
  color: string | null;
  opening: DikeyStorOpening | null;
  drive: DriveOptions;
  laser: boolean;
}

export type PliseKind = 'screwed' | 'adhesive' | 'slim' | 'double' | 'hook' | 'portray';

/** Plise türleri, gösterim sırasıyla (Ayarlar → Türler satırları; tür çizimi belirlediği için liste koddan gelir, Revize AN). */
export const PLISE_KINDS: readonly PliseKind[] = ['screwed', 'adhesive', 'slim', 'double', 'hook', 'portray'];

/** Plisenin hangi cama takıldığı (Revize AB): `null` = Tam (bütün cam), eski kayıtlar böyle okunur. */
export type PlisePane = 'upper' | 'lower';

export interface PliseOptions {
  /** Perde rengi (Revize AQ): çiftte iki bölmede ortak (`applyPlisePatch`). `frameColor` (Kasa) ayrı alan. */
  color: string | null;
  kind: PliseKind | null;
  frameColor: string | null;
  /** Üst ya da alt cam (cam balkon iki parça); `null` = Tam. Çiftli Sistem'de hep `null`. */
  pane: PlisePane | null;
}

export type TulGather = 'left' | 'right' | 'both';

export interface TulOptions {
  /** Perde rengi (Revize AQ): her tül katmanının kendi rengi. */
  color: string | null;
  gather: TulGather | null;
}

export interface FonOptions {
  /** Saklanan hex (serbest renk seçici, Teslim Revize AI); eski kayıtlarda eski paletten bir hex olabilir, aynı alan. */
  color: string | null;
  gather: boolean;
  border: CurtainSide | null;
  fringe: CurtainSide | null;
  pompom: CurtainSide | null;
}

/** Güneşlik (Revize AQ): tek seçenek perde rengi; her güneşliğin kendi rengi. Boşsa satır `NULL` saklanır. */
export interface GuneslikOptions {
  color: string | null;
}

/** Seçenek taşıyan tipler ve seçenek şekilleri. */
export interface OptionsByType {
  tul: TulOptions;
  guneslik: GuneslikOptions;
  fon: FonOptions;
  stor: StorOptions;
  dikey_stor: DikeyStorOptions;
  zebra: ZebraOptions;
  tul_stor: TulStorOptions;
  jaluzi: JaluziOptions;
  plise: PliseOptions;
  katlama: KatlamaOptions;
}

export type OptionedType = keyof OptionsByType;

export type ProductOptions = OptionsByType[OptionedType];

const OPTIONED_TYPES: ReadonlySet<string> = new Set<OptionedType>(['tul', 'guneslik', 'fon', 'stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'katlama']);

/** Tipin seçeneği var mı (rustik, duvar kağıdı: yok). */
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
      return { color: null, gather: null };
    case 'guneslik':
      return { color: null };
    case 'fon':
      return { color: null, gather: false, border: null, fringe: null, pompom: null };
    case 'stor':
      return { color: null, drive: emptyDrive(), jumboFrame: null, slatCount: 0, slatColor: null, slatColorOther: null, laser: false };
    case 'dikey_stor':
      return { color: null, opening: null, drive: emptyDrive(), laser: false };
    case 'zebra':
      return { color: null, drive: emptyDrive(), jumboFrame: null };
    case 'tul_stor':
    case 'katlama':
      return { color: null, drive: emptyDrive() };
    case 'jaluzi':
      return { color: null, material: null, variant: null, drive: emptyDrive(), ribbon: false, ribbonColor: null, zigil: null };
    case 'plise':
      return { color: null, kind: null, frameColor: null, pane: null };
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
  drive: { manual: 'Manuel', reducer: 'Redüktör', motor: 'Motor' } satisfies Record<DriveKind, string>,
  power: { rechargeable: 'Şarjlı', electric: 'Elektrikli', automation: 'Otomasyon' } satisfies Record<MotorPower, string>,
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
  pane: { upper: 'Üst Cam', lower: 'Alt Cam' } satisfies Record<PlisePane, string>,
  slatColor: {
    white: 'Beyaz',
    cream: 'Krem',
    black: 'Siyah',
    gold: 'Gold',
    gray: 'Gri',
    anthracite: 'Antrasit',
    other: 'Diğer',
  } satisfies Record<SlatColor, string>,
} as const;

/** Seçilen çıta renginin çizim karşılığı (Teslim BP); 'Diğer'in rengi `slatColorOther`te. */
const SLAT_COLOR_HEX: Record<Exclude<SlatColor, 'other'>, string> = {
  white: '#FFFFFF',
  cream: '#F3E5C3',
  black: '#1A1A1A',
  gold: '#D4AF37',
  gray: '#9AA0A3',
  anthracite: '#3B4146',
};

/** Çıta renginin hex'i (çizim ve çip örneği ortak); 'Diğer'de seçilen renk, yoksa ya da eski yazılı adsa `null`. */
export function slatColorHex(color: SlatColor, other: string | null): string | null {
  return color === 'other' ? normalizeHex(other) : SLAT_COLOR_HEX[color];
}

/** Çıta rengi seçenekleri, form sırasıyla. */
export const SLAT_COLORS: readonly SlatColor[] = ['white', 'cream', 'black', 'gold', 'gray', 'anthracite', 'other'];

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
  const side = oneOf<CurtainSide>(source.side, ['left', 'right']);
  // Eski kayıt (Revize U1): `automation` çalışma şekli artık motor + Otomasyon tipi; eski güç düşer.
  if (source.kind === 'automation') return { kind: 'motor', power: 'automation', side };
  return {
    kind: oneOf<DriveKind>(source.kind, ['manual', 'reducer', 'motor']),
    power: oneOf<MotorPower>(source.power, ['rechargeable', 'electric', 'automation']),
    side,
  };
}

/** Ham JSON nesnesini tipin şekline getirir; geçersiz alan varsayılana düşer. */
function readOptions(type: OptionedType, source: Record<string, unknown>): ProductOptions {
  switch (type) {
    case 'tul':
      return { color: textOrNull(source.color), gather: oneOf<TulGather>(source.gather, ['left', 'right', 'both']) };
    case 'guneslik':
      return { color: textOrNull(source.color) };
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
        color: textOrNull(source.color),
        drive: readDrive(source.drive),
        jumboFrame: typeof source.jumboFrame === 'boolean' ? source.jumboFrame : null,
        slatCount: typeof count === 'number' && Number.isInteger(count) && count > 0 ? count : 0,
        slatColor: oneOf<SlatColor>(source.slatColor, SLAT_COLORS),
        slatColorOther: textOrNull(source.slatColorOther),
        laser: source.laser === true,
      };
    }
    case 'dikey_stor':
      return {
        color: textOrNull(source.color),
        opening: oneOf<DikeyStorOpening>(source.opening, ['left', 'right', 'center']),
        drive: readDrive(source.drive),
        laser: source.laser === true,
      };
    case 'zebra':
      return { color: textOrNull(source.color), drive: readDrive(source.drive), jumboFrame: typeof source.jumboFrame === 'boolean' ? source.jumboFrame : null };
    case 'tul_stor':
    case 'katlama':
      return { color: textOrNull(source.color), drive: readDrive(source.drive) };
    case 'jaluzi':
      return {
        color: textOrNull(source.color),
        material: oneOf<JaluziMaterial>(source.material, ['metal', 'wood', 'fabric']),
        variant: textOrNull(source.variant),
        drive: readDrive(source.drive),
        ribbon: source.ribbon === true,
        ribbonColor: textOrNull(source.ribbonColor),
        zigil: typeof source.zigil === 'boolean' ? source.zigil : null,
      };
    case 'plise':
      return {
        color: textOrNull(source.color),
        kind: oneOf<PliseKind>(source.kind, PLISE_KINDS),
        frameColor: textOrNull(source.frameColor),
        pane: oneOf<PlisePane>(source.pane, ['upper', 'lower']),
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

/** Motor tipi gerektiren çalışma şekli (yalnız motor). */
/**
 * Fon süsü anahtarı açık görünür mü (Teslim Revize AI): kayıtlı yön varsa açık; yoksa yalnız satır içi "açıldı, yön
 * bekleniyor" durumunda (`pending`). Yön seçilene kadar veri yazılmaz, yönsüz kapanış süs eklemez.
 */
export function trimSwitchOn(side: CurtainSide | null, pending: boolean): boolean {
  return side !== null || pending;
}

export function needsPower(kind: DriveKind | null): boolean {
  return kind === 'motor';
}

/** Yön gerektiren çalışma şekli (redüktör, motor). */
export function needsSide(kind: DriveKind | null): boolean {
  return kind === 'reducer' || kind === 'motor';
}

/**
 * Yön satırının başlığı (Revize T2): çalışma şekli seçilmemiş ya da manuel "Zincir Yönü" (`chain_side`),
 * redüktör "Redüktör Yönü", motor "Motor Yönü" (`drive.side`).
 */
export function driveSideTitle(kind: DriveKind | null): string {
  if (kind === 'reducer') return 'Redüktör Yönü';
  if (kind === 'motor') return 'Motor Yönü';
  return 'Zincir Yönü';
}

/**
 * Tipin çalışma şekli seçenekleri (Revize Q). Jaluzi: malzemeden bağımsız her zaman
 * manuel/redüktör/motor (Revize U1: otomasyon motor tipi). Stor, dikey stor, zebra, tül stor, katlama: manuel, motor (zebrada motor
 * Revize AD ile geldi, T2/U1'deki "motor yok" kararı geri alındı). Diğer tipler `[]`.
 */
export function driveChoices(layer: { type: ProductType; options?: unknown }): readonly DriveKind[] {
  switch (layer.type) {
    case 'jaluzi':
      return ['manual', 'reducer', 'motor'];
    case 'stor':
    case 'dikey_stor':
    case 'zebra':
    case 'tul_stor':
    case 'katlama':
      return ['manual', 'motor'];
    default:
      return [];
  }
}

/**
 * Çalışma şekli çipinde SEÇİLİ görünen değer (Teslim Revize AI): `Manuel` çipi geri geldi; motor ya da redüktör yoksa
 * (`kind` `null` ya da `manual`) `Manuel` seçili görünür. Çipler `driveChoices`ten gelir.
 */
export function driveChipSelected(kind: DriveKind | null): DriveKind {
  return kind ?? 'manual';
}

/**
 * Çalışma şekli çipine dokunma (Teslim Revize AI): `tapped` dokunulan çip. Yeni `kind` döner; `null` = değişiklik yok.
 * Seçili Motor ya da Redüktör'e yeniden dokunmak ve Manuel'e dokunmak `manual` yazar; zaten seçili Manuel'e (`null` ya
 * da `manual`) dokunmak değişiklik yapmaz.
 */
export function driveChipTap(current: DriveKind | null, tapped: DriveKind): DriveKind | null {
  if (tapped === 'manual') return current === 'manual' || current === null ? null : 'manual';
  return current === tapped ? 'manual' : tapped;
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
        ribbonColor: source.ribbon ? source.ribbonColor : null,
        drive: normalizeDrive(source.drive, driveChoices({ type: 'jaluzi', options: source })),
      } satisfies JaluziOptions;
    }
    case 'stor':
    case 'zebra':
    case 'tul_stor':
    case 'katlama':
    case 'dikey_stor': {
      const source = options as StorOptions | ZebraOptions | DikeyStorOptions | TulStorOptions | KatlamaOptions;
      return { ...source, drive: normalizeDrive(source.drive, driveChoices({ type })) };
    }
    case 'plise': {
      // Çiftli Sistem iki bölmeyi zaten üst/alt taşır; cam seçimi anlamsız (Revize AB/6).
      const source = options as PliseOptions;
      return source.kind === 'double' && source.pane !== null ? { ...source, pane: null } : source;
    }
    default:
      return options;
  }
}

// ---------------------------------------------------------------------------
// Katman erişimi, birleştirme ve özet metni

/** Katmanın seçeneği (seçeneği olmayan tipte `null`: güneşlik, rustik, duvar kağıdı). */
export function layerOptions(layer: ProductLayer): ProductOptions | null {
  return 'options' in layer ? layer.options : null;
}

/**
 * Çalışma şekli seçeneği olan katmanda (jaluzi, stor, zebra, dikey stor, tül stor, katlama) `drive`; diğerlerinde `null`.
 * Tül storun stor bölmesi çalışma şeklini okumaz (Revize AE): `null`.
 */
export function layerDrive(layer: ProductLayer): DriveOptions | null {
  switch (layer.type) {
    case 'tul_stor':
      if (layer.pairPart === 'stor') return null;
      return (layer.options as { drive: DriveOptions } | undefined)?.drive ?? null;
    case 'jaluzi':
    case 'stor':
    case 'zebra':
    case 'dikey_stor':
    case 'katlama':
      // PDF çizim modeli (`SketchLayer`) seçenek taşımaz, zinciri zaten çözülmüş getirir: `options` yoksa seçim yok.
      return (layer.options as { drive: DriveOptions } | undefined)?.drive ?? null;
    default:
      return null;
  }
}

/**
 * Zincir yönü bu katmanda anlamlı mı: çalışma şekli seçilmemiş ya da manuel (L4). Motor
 * ve redüktörde zincir yoktur. Saklı `chain_side`e dokunulmaz.
 */
export function driveAllowsChain(layer: ProductLayer): boolean {
  const kind = layerDrive(layer)?.kind ?? null;
  return kind === null || kind === 'manual';
}

type DrivePatch = Partial<DriveOptions>;
type WithDrive<T extends { drive: DriveOptions }> = Partial<Omit<T, 'drive'>> & { drive?: DrivePatch };

/**
 * Seçenek yaması (L4): yalnız değişen alanlar; `drive` iç içe kısmi. Tipe göre birleşim:
 * üst seçimi (malzeme, çalışma şekli) değiştiren yama alt seçimleri sıfırlar (`mergeOptions`).
 */
export type OptionsPatch =
  | WithDrive<JaluziOptions>
  | WithDrive<StorOptions>
  | WithDrive<ZebraOptions>
  | WithDrive<TulStorOptions>
  | WithDrive<DikeyStorOptions>
  | WithDrive<KatlamaOptions>
  | Partial<PliseOptions>
  | Partial<TulOptions>
  | Partial<GuneslikOptions>
  | Partial<FonOptions>;

/**
 * Yamayı birleştirir ve geçerlilik kurallarını uygular. Malzeme değişince tür (`variant`) ve çalışma şekli
 * sıfırlanır, çalışma şekli değişince güç ve yön sıfırlanır; yama ikisini birlikte veriyorsa verilen kalır
 * (sonra `normalizeOptions` uymayanı yine temizler).
 */
export function mergeOptions<T extends OptionedType>(type: T, current: OptionsByType[T], patch: OptionsPatch): OptionsByType[T];
export function mergeOptions(type: OptionedType, current: ProductOptions, patch: OptionsPatch): ProductOptions {
  const { drive: drivePatch, ...flat } = patch as { drive?: DrivePatch } & Record<string, unknown>;
  const next: Record<string, unknown> = { ...current, ...flat };

  if ('drive' in current) {
    const before = current.drive;
    let drive: DriveOptions = { ...before, ...drivePatch };
    if (drivePatch?.kind !== undefined && drivePatch.kind !== before.kind) {
      drive = { kind: drivePatch.kind, power: drivePatch.power ?? null, side: drivePatch.side ?? null };
    }
    next.drive = drive;
  }

  if (type === 'jaluzi') {
    const before = current as JaluziOptions;
    const materialPatch = (flat as Partial<JaluziOptions>).material;
    if (materialPatch !== undefined && materialPatch !== before.material) {
      next.variant = (flat as Partial<JaluziOptions>).variant ?? null;
      next.drive = { ...emptyDrive(), ...drivePatch };
    }
  }

  return normalizeOptions(type, next as unknown as ProductOptions);
}

/** İki seçenek aynı içerik mi (anahtar sırasından bağımsız, kayıtla aynı biçime çevrilerek). */
export function sameOptions(type: OptionedType, a: ProductOptions, b: ProductOptions): boolean {
  return (
    JSON.stringify(readOptions(type, a as unknown as Record<string, unknown>)) ===
    JSON.stringify(readOptions(type, b as unknown as Record<string, unknown>))
  );
}

/** `chainSide`: zincir yönü (Revize T2); verilirse "Zincir Sağ" yazılır (yalnız zincir anlamlıysa). "Manuel" metne yazılmaz (Teslim Revize AH): eski kayıtta da. */
function driveParts(drive: DriveOptions, chainSide: CurtainSide | null = null): string[] {
  const parts: string[] = [];
  if (drive.kind !== null && drive.kind !== 'manual') parts.push(OPTION_LABELS.drive[drive.kind]);
  if (chainSide !== null && (drive.kind === null || drive.kind === 'manual')) parts.push(`Zincir ${OPTION_LABELS.side[chainSide]}`);
  if (drive.power !== null) parts.push(OPTION_LABELS.power[drive.power]);
  if (drive.side !== null) parts.push(OPTION_LABELS.side[drive.side]);
  return parts;
}

/** Ek kalem adı (L6, U1): "Motor · Şarjlı", "Motor · Otomasyon". Motor dışında `null`. */
export function driveAddonName(drive: DriveOptions): string | null {
  if (drive.kind !== 'motor') return null;
  const power = drive.power === null ? null : OPTION_LABELS.power[drive.power];
  return power === null ? OPTION_LABELS.drive.motor : `${OPTION_LABELS.drive.motor} · ${power}`;
}

/**
 * Süs seçeneklerinin ek kalem adları (Revize V3): fon Bordür, Saçak, Bulyon. Seçenek açılınca bu adla
 * `source: 'option'` ek kalem kendiliğinden açılır (`syncOptionAddons`). Sıra özet metnindeki sıradır.
 * Jaluzi Kurdele artık ek kalem değil (Teslim Revize AG): fiyatlı eski Kurdele kalemi durur, elle silinir.
 */
export const DECORATION_ADDON_NAMES = { border: 'Bordür', fringe: 'Saçak', pompom: 'Bulyon' } as const;

/** Toplama kaleminin tabanı (fon ve tül) ve katalogsuz/katalogdan ek parça tabanları (Teslim Revize AH). */
export const GATHER_ADDON_NAME = 'Toplama';
export const ZIGIL_ADDON_NAME = 'Zıgıl';
export const JUMBO_ADDON_NAME = 'Jumbo Kasa';

/** Ek kalem tabanları (Teslim Revize AH): seçeneği açık olan katmanın kalem adı tabanları; "Taban" ya da "Taban · katalog etiketi". */
export function layerAddonBases(layer: ProductLayer): string[] {
  const names: string[] = [];
  switch (layer.type) {
    case 'fon':
      if (layer.options.gather) names.push(GATHER_ADDON_NAME);
      if (layer.options.border !== null) names.push(DECORATION_ADDON_NAMES.border);
      if (layer.options.fringe !== null) names.push(DECORATION_ADDON_NAMES.fringe);
      if (layer.options.pompom !== null) names.push(DECORATION_ADDON_NAMES.pompom);
      break;
    case 'tul':
      if (layer.options.gather !== null) names.push(GATHER_ADDON_NAME);
      break;
    case 'jaluzi':
      if (layer.options.zigil === true) names.push(ZIGIL_ADDON_NAME);
      break;
    case 'stor':
    case 'zebra':
      if (layer.options.jumboFrame === true) names.push(JUMBO_ADDON_NAME);
      break;
    default:
      break;
  }
  return names;
}

/** Seçenek açılınca kendiliğinden kalem açan tabanlar; Zıgıl ve Jumbo Kasa açmaz (Teslim Revize AH). */
export const AUTO_ADDON_BASES: readonly string[] = [GATHER_ADDON_NAME, ...Object.values(DECORATION_ADDON_NAMES)];

/** Kalem adı bu tabanın adı mı: tabanın kendisi ya da "Taban · katalog etiketi". */
export function isBaseAddonName(name: string, base: string): boolean {
  return name === base || name.startsWith(`${base} · `);
}

/** Tül toplama miktarı (adet): sol ya da sağ 1, sol + sağ 2; fon toplaması 1. */
export function gatherAddonQuantity(layer: ProductLayer): number {
  return layer.type === 'tul' && layer.options.gather === 'both' ? 2 : 1;
}

/**
 * Seçeneklerin tek satırlık özeti: "Ahşap · 25 mm · Motor · Şarjlı · Sağ · Kurdele · Zıgıl". Hiç seçim yoksa
 * (ya da tipin seçeneği yoksa) `null`. Belge ve özet ekranı aynı metni basar; arama dizinine girmez.
 */
export function optionsSummary(layer: ProductLayer, { gather: withGather = true }: { gather?: boolean } = {}): string | null {
  const parts: string[] = [];
  switch (layer.type) {
    case 'jaluzi': {
      const options = layer.options;
      if (options.material !== null) parts.push(OPTION_LABELS.material[options.material]);
      if (options.variant !== null) parts.push(options.variant);
      parts.push(...driveParts(options.drive, layer.chainSide));
      // Kurdele rengi yalnız çizimde görünür, metne girmez; Zıgıl Hayır da yazılmaz (Teslim Revize AG).
      if (options.ribbon) parts.push('Kurdele');
      if (options.zigil === true) parts.push('Zıgıl');
      break;
    }
    case 'stor': {
      const options = layer.options;
      parts.push(...driveParts(options.drive, layer.chainSide));
      if (options.jumboFrame === true) parts.push('Jumbo Kasa');
      if (options.slatCount > 0) {
        parts.push(`${options.slatCount} Çıta`);
        if (options.slatColor !== null) {
          // Seçilmiş hex metne girmez (kurdele rengi gibi yalnız çizimde görünür); eski kayıttaki yazılı ad basılır.
          const written = options.slatColorOther === null ? null : normalizeOptionalText(options.slatColorOther);
          const other = normalizeHex(written) === null ? written : null;
          parts.push(`Çıta: ${options.slatColor === 'other' ? (other ?? OPTION_LABELS.slatColor.other) : OPTION_LABELS.slatColor[options.slatColor]}`);
        }
      }
      if (options.laser) parts.push('Lazer Kesim');
      break;
    }
    case 'zebra':
      parts.push(...driveParts(layer.options.drive, layer.chainSide));
      if (layer.options.jumboFrame === true) parts.push('Jumbo Kasa');
      break;
    case 'tul_stor':
      // Tek ayar başlangıç bölmesinde (Revize AE): stor bölmesinde metin yok, özet ve belgede tek satır.
      if (layer.pairPart !== 'stor') parts.push(...driveParts(layer.options.drive, layer.chainSide));
      break;
    case 'katlama':
      parts.push(...driveParts(layer.options.drive, layer.chainSide));
      break;
    case 'dikey_stor': {
      const options = layer.options;
      if (options.opening !== null) parts.push(`${OPTION_LABELS.opening[options.opening]} Açılır`);
      parts.push(...driveParts(options.drive, layer.chainSide));
      if (options.laser) parts.push('Lazer Kesim');
      break;
    }
    case 'plise': {
      const options = layer.options;
      if (options.pane !== null) parts.push(OPTION_LABELS.pane[options.pane]);
      if (options.kind !== null) parts.push(OPTION_LABELS.pliseKind[options.kind]);
      if (options.frameColor !== null) parts.push(`Kasa: ${options.frameColor}`);
      break;
    }
    case 'tul':
      if (withGather && layer.options.gather !== null) parts.push(`Toplama ${OPTION_LABELS.gather[layer.options.gather]}`);
      break;
    case 'fon': {
      const options = layer.options;
      // Çizim rengi ürün bilgisi değil, tuvalde görünüm içindir (Teslim Y): metne girmez.
      if (withGather && options.gather) parts.push('Toplama');
      if (options.border !== null) parts.push(`Bordür ${OPTION_LABELS.side[options.border]}`);
      if (options.fringe !== null) parts.push(`Saçak ${OPTION_LABELS.side[options.fringe]}`);
      if (options.pompom !== null) parts.push(`Bulyon ${OPTION_LABELS.side[options.pompom]}`);
      break;
    }
    default:
      return null;
  }
  return parts.length === 0 ? null : parts.join(' · ');
}
