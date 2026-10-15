/**
 * Müşteri / satıcı imzası (Sözleşme + İmza contract S-b, S-i). İmzadan YALNIZ
 * çizginin şekli saklanır: alanın boyutu ve çizgilerin nokta koordinatları.
 * Zaman, hız, basınç, kalem eğimi toplanmaz ve saklanmaz (KVKK: dinamik imza
 * verisi biyometriye kayar). `Signature` bilerek üç alandan fazlasını taşımaz;
 * test bunu sabitler.
 */
export interface Signature {
  /** İmza alanının imza anındaki genişliği ve yüksekliği (koordinat uzayı). */
  width: number;
  height: number;
  /** Her çizgi düz `[x0, y0, x1, y1, ...]`, alan koordinatında, 1 ondalık yuvarlanmış. */
  strokes: number[][];
}

/** Çok kısa çizgi eşiği (S-h): toplam uzunluk alan genişliğinin bu oranından azsa imza sayılmaz (yanlış dokunma). */
export const MIN_SIGNATURE_LENGTH_RATIO = 0.1;

/** Koordinatı 1 ondalığa yuvarlar. */
export function roundCoordinate(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Ham noktalardan (yuvarlanmış, yalnız şekil) imza kurar; başka alan eklenmez. */
export function createSignature(width: number, height: number, strokes: readonly (readonly number[])[]): Signature {
  return {
    width: roundCoordinate(width),
    height: roundCoordinate(height),
    strokes: strokes.filter((stroke) => stroke.length >= 2).map((stroke) => stroke.map(roundCoordinate)),
  };
}

function strokeLength(stroke: readonly number[]): number {
  let total = 0;
  for (let i = 2; i + 1 < stroke.length; i += 2) {
    total += Math.hypot(stroke[i] - stroke[i - 2], stroke[i + 1] - stroke[i - 1]);
  }
  return total;
}

/** Bütün çizgilerin toplam uzunluğu (alan koordinatında). */
export function signatureLength(sig: Pick<Signature, 'strokes'>): number {
  return sig.strokes.reduce((sum, stroke) => sum + strokeLength(stroke), 0);
}

/** Geçerli imza: alan boyutu pozitif ve toplam uzunluk eşiğin altında değil. */
export function isSignatureValid(sig: Signature): boolean {
  if (!(sig.width > 0) || !(sig.height > 0)) return false;
  return signatureLength(sig) >= sig.width * MIN_SIGNATURE_LENGTH_RATIO;
}

/**
 * Tek `d` dizgesi (M/L). Ekran (Skia `Path.MakeFromSVGString`) ve PDF aynı
 * fonksiyonu kullanır, ikinci çizim kodu yazılmaz. Tek noktalı çizgi
 * (dokunuş) kendi üzerine bir çizgi olur; yuvarlak uç nokta olarak görünür.
 */
export function signatureToSvgPath(sig: Pick<Signature, 'strokes'>): string {
  const parts: string[] = [];
  for (const stroke of sig.strokes) {
    if (stroke.length < 2) continue;
    parts.push(`M${stroke[0]} ${stroke[1]}`);
    if (stroke.length === 2) parts.push(`L${stroke[0]} ${stroke[1]}`);
    for (let i = 2; i + 1 < stroke.length; i += 2) parts.push(`L${stroke[i]} ${stroke[i + 1]}`);
  }
  return parts.join(' ');
}

/** Saklanan JSON'u okur; şekli bozuksa `null` (yalnız üç alan geçer, fazlası atılır). */
export function parseSignature(json: string): Signature | null {
  try {
    const raw = JSON.parse(json) as Partial<Signature> | null;
    if (raw === null || typeof raw !== 'object') return null;
    const { width, height, strokes } = raw;
    if (typeof width !== 'number' || typeof height !== 'number' || !Array.isArray(strokes)) return null;
    const clean: number[][] = [];
    for (const stroke of strokes) {
      if (!Array.isArray(stroke) || !stroke.every((n) => typeof n === 'number')) return null;
      clean.push(stroke);
    }
    return { width, height, strokes: clean };
  } catch {
    return null;
  }
}
