import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

import {
  Barlow_400Regular,
  Barlow_600SemiBold,
  Barlow_700Bold,
} from '@expo-google-fonts/barlow';
import {
  BarlowSemiCondensed_600SemiBold,
  BarlowSemiCondensed_700Bold,
} from '@expo-google-fonts/barlow-semi-condensed';

/**
 * Belge yazı tipi (PDF Belge B-g): Barlow (400, 600, 700) ve Barlow Semi
 * Condensed (600, 700, rakamlarda) base64 `@font-face` olarak HTML'e gömülür.
 * Kaynak: uygulamanın zaten paketlediği `@expo-google-fonts` dosyaları
 * (`expo-asset` ile yerel dosya, `expo-file-system` ile base64). Dış URL YOK,
 * sahada internet olmayabilir. Sonuç modül içinde bir kez önbelleğe alınır.
 * Yükleme başarısız olursa boş CSS döner (`console.warn`): belge sistem
 * sans-serif ile yine üretilir, kullanıcı durdurulmaz.
 */

const FACES: { family: string; weight: number; module: number }[] = [
  { family: 'Barlow', weight: 400, module: Barlow_400Regular },
  { family: 'Barlow', weight: 600, module: Barlow_600SemiBold },
  { family: 'Barlow', weight: 700, module: Barlow_700Bold },
  { family: 'Barlow Semi Condensed', weight: 600, module: BarlowSemiCondensed_600SemiBold },
  { family: 'Barlow Semi Condensed', weight: 700, module: BarlowSemiCondensed_700Bold },
];

let cached: Promise<string> | null = null;

async function loadFontCss(): Promise<string> {
  const rules = await Promise.all(
    FACES.map(async (face) => {
      const asset = Asset.fromModule(face.module);
      await asset.downloadAsync();
      const uri = asset.localUri ?? asset.uri;
      const base64 = await new File(uri).base64();
      return `@font-face{font-family:'${face.family}';font-weight:${face.weight};font-style:normal;src:url(data:font/ttf;base64,${base64}) format('truetype');}`;
    })
  );
  return rules.join('');
}

/** Gömülü yazı tiplerinin CSS'i; hata olursa boş dizge (önbelleğe alınmaz, sonraki üretimde yeniden denenir). */
export function loadDocumentFontCss(): Promise<string> {
  if (cached === null) {
    cached = loadFontCss().catch((error: unknown) => {
      console.warn('Belge yazı tipleri yüklenemedi, sistem yazı tipi kullanılacak.', error);
      cached = null;
      return '';
    });
  }
  return cached;
}
