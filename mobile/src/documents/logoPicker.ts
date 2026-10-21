import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

import { logoResizeTarget } from '../lib/logoSize';

/**
 * Logo seçiminin platform katmanı (Logo contract §1, §3): `expo-image-picker`
 * ve `expo-image-manipulator`ı import eden TEK dosya (yedeğin `backupFiles.ts`
 * deseni). Galeriden bir görsel seçtirir, uzun kenarı 600 px'e indirir (büyütme
 * yok), PNG'ye çevirir (saydamlık korunur; HEIC vb. de buradan geçince PNG olur)
 * ve `data:image/png;base64,...` döner. Kırpma yok.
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
  return `data:image/png;base64,${saved.base64}`;
}
