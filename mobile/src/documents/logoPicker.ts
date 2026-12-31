import { AlphaType, ColorType, Skia } from '@shopify/react-native-skia';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

import { logoTrimBounds, type LogoTrimBounds } from '@shared/lib/logoTrim';
import { fitLogoToLimit, logoResizeTarget } from '@shared/lib/logoSize';

/**
 * Logo seçiminin platform katmanı (Logo contract §1, §3): `expo-image-picker`
 * ve `expo-image-manipulator`ı import eden TEK dosya (yedeğin `backupFiles.ts`
 * deseni). Galeriden bir görsel seçtirir, uzun kenarı 600 px'e indirir (büyütme
 * yok), PNG'ye çevirir (saydamlık korunur; HEIC vb. de buradan geçince PNG olur),
 * logonun içindeki boş kenarı (saydam ya da beyaz) otomatik kırpar (Teslim Revize AL3)
 * ve `data:image/png;base64,...` döner. Bulut sınırını aşan logo sığana kadar küçültülür (`fitLogoToLimit`). Kırpma başarısız olursa kırpılmamış logo döner.
 *
 * Sonuç: `string` = seçildi, `null` = kullanıcı vazgeçti (hata değil). Okuma ya
 * da küçültme başarısızsa fırlatır; çağıran "Logo yüklenemedi" der.
 */
export async function pickLogoDataUri(): Promise<string | null> {
  const picked = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1 });
  if (picked.canceled || picked.assets.length === 0) return null;

  const asset = picked.assets[0];
  const context = ImageManipulator.manipulate(asset.uri);
  const target = logoResizeTarget(asset.width, asset.height);
  if (target !== null) context.resize(target);
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.PNG, base64: true });
  if (saved.base64 === undefined || saved.base64 === '') throw new Error('Logo base64 üretilemedi.');

  const logo = (await trimLogoMargins(saved.uri, saved.base64)) ?? { ...saved, base64: saved.base64 };
  return fitLogoToLimit(toDataUri(logo.base64), (maxEdge) => renderLogoAt(logo, maxEdge));
}

interface LogoFile {
  uri: string;
  width: number;
  height: number;
  base64: string;
}

const toDataUri = (base64: string): string => `data:image/png;base64,${base64}`;

/** Logoyu uzun kenarı `maxEdge` olacak şekilde yeniden yazar; zaten küçükse olduğu gibi döner. */
async function renderLogoAt(logo: LogoFile, maxEdge: number): Promise<string> {
  const target = logoResizeTarget(logo.width, logo.height, maxEdge);
  if (target === null) return toDataUri(logo.base64);
  const rendered = await ImageManipulator.manipulate(logo.uri).resize(target).renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.PNG, base64: true });
  if (saved.base64 === undefined || saved.base64 === '') throw new Error('Logo base64 üretilemedi.');
  return toDataUri(saved.base64);
}

/** PNG'yi Skia ile çözüp RGBA pikselleri okur, kırpılacak kutuyu bulur. Çözülemezse `null`. */
function decodeTrimBounds(base64: string): LogoTrimBounds | null {
  const data = Skia.Data.fromBase64(base64);
  const image = Skia.Image.MakeImageFromEncoded(data);
  if (image === null) return null;
  const width = image.width();
  const height = image.height();
  const pixels = image.readPixels(0, 0, { width, height, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul });
  if (!(pixels instanceof Uint8Array)) return null;
  return logoTrimBounds(pixels, width, height);
}

/**
 * Boş kenarı kırpılmış PNG; kırpılacak bir şey yoksa `null`. Her hata (Skia çözme, okuma, kırpma)
 * yakalanır: uyarı yazılır ve `null` döner, yani kırpılmamış logo kullanılır, yükleme başarısız sayılmaz.
 */
async function trimLogoMargins(uri: string, base64: string): Promise<LogoFile | null> {
  try {
    const bounds = decodeTrimBounds(base64);
    if (bounds === null) return null;
    const cropped = await ImageManipulator.manipulate(uri).crop(bounds).renderAsync();
    const result = await cropped.saveAsync({ format: SaveFormat.PNG, base64: true });
    return result.base64 === undefined || result.base64 === '' ? null : { ...result, base64: result.base64 };
  } catch (error) {
    console.warn('Logo kenarı kırpılamadı, kırpılmamış logo kullanılıyor', error);
    return null;
  }
}
