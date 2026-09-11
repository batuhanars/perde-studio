import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { hasMark } from '../../../domain/mark';
import type { Mark, MarkType } from '../../../domain/types';
import type { BodyRect } from './productLayerGeometry';

/**
 * Etiketlerin gövdeye oranlanmış konumları — `MarkShapes`taki şekil
 * oranlarıyla aynı kaynaktan (`Perde Olcu Ekrani.dc.html` satır 256, 260, 263;
 * o pencerenin gövdesi 400x270).
 *
 * Eşiğin etiketi yok — tasarımda da yok (ince şerit kendini anlatıyor).
 *
 * **Kalorifer etiketi tasarımdan farklı olarak kutunun ÜSTÜNDE.** Tasarımda
 * kutunun içinde (`bottom:6px`) duruyor ve 400px'lik gövdede rahat sığıyor;
 * bizim gövde cihazda daha dar olduğu için kutu da dar kalıyor ve etiket
 * kutunun sağına, eşik şeridinin üstüne taşıyordu (cihaz doğrulaması). Çentik
 * etiketi zaten kutusunun üstünde — ikisi artık aynı davranıyor.
 */
const LABEL_POSITIONS: Partial<Record<MarkType, { left: number; top: number }>> = {
  curve: { left: 20 / 400, top: 104 / 270 },
  radiatorGap: { left: 60 / 400, top: (270 - 38 - 22) / 270 },
  notch: { left: (400 - 78 - 70 + 6) / 400, top: (270 - 24 - 22) / 270 },
};

/**
 * Etiket puntosu tasarımda 11-12; burada **10**.
 *
 * Gerekçe: tasarımın işaret penceresi 400px gövdeye çizilmiş, bizimki cihazda
 * ~300dp. Şekiller oranlandığı için küçülüyor ama punto sabit kalırsa etiket
 * kutusundan taşıyor (cihaz doğrulamasında "KALORİFER" kutusunun sağına
 * taşıyordu). Punto küçültüldü, kırpma tercih edilmedi — yarım kelime
 * ("KALORİFE…") hiç yazmamaktan kötü.
 */
const LABEL_SIZE_CLASS = 'text-[10px]';

/** Etiket metinleri tasarımdan birebir (satır 256, 260, 263). */
const LABEL_TEXTS: Partial<Record<MarkType, string>> = {
  curve: 'KAVİS',
  radiatorGap: 'KALORİFER',
  notch: 'ÇENTİK',
};

interface MarkLabelsProps {
  marks: readonly Mark[];
  body: BodyRect;
}

/**
 * İşaret etiketleri (F0-11 — contract §7j).
 *
 * Ayrı component, çünkü contract §1: **Skia şekil çizer, RN yazı çizer.**
 * Şekiller `MarkShapes`ta.
 *
 * İşaretler tuvalde dokunulabilir değil — aç/kapa sağ paneldeki çiplerle
 * (tasarım da böyle); bu yüzden `pointerEvents="none"`.
 */
export function MarkLabels({ marks, body }: MarkLabelsProps) {
  const width = body.right - body.left;
  const height = body.bottom - body.top;
  if (width <= 0 || height <= 0) return null;

  return (
    <>
      {(Object.keys(LABEL_TEXTS) as MarkType[]).map((type) => {
        if (!hasMark(marks, type)) return null;
        const position = LABEL_POSITIONS[type];
        const text = LABEL_TEXTS[type];
        if (position === undefined || text === undefined) return null;

        return (
          <View
            key={type}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: body.left + width * position.left,
              top: body.top + height * position.top,
            }}
          >
            <AppText
              variant="label"
              className={
                type === 'curve'
                  ? `${LABEL_SIZE_CLASS} font-sans-bold tracking-[0.06em] text-primary-dark`
                  : `${LABEL_SIZE_CLASS} font-sans-bold tracking-[0.04em] text-text-muted`
              }
              numberOfLines={1}
            >
              {text}
            </AppText>
          </View>
        );
      })}
    </>
  );
}
