import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { NOTE_MARKER_HIT_DP, NOTE_MARKER_VISIBLE_DP } from '@shared/drawing/noteMarkerGeometry';

interface NoteMarkerProps {
  /** İşaretin görünen dairesinin merkezi, bulunduğu katmanın koordinatlarında. */
  cx: number;
  cy: number;
  onPress: () => void;
  accessibilityLabel: string;
}

/**
 * Notu olan hedefin tuvaldeki "!" işareti (Ölçü Modeli v2 §3h): dolu daire,
 * zemin `primary` (eksik ölçünün kehribar `?`ından ayrışsın, yeni ton yok),
 * içinde beyaz "!". Görünen çap 22dp, dokunma hedefi 44pt (F0-10). Dokununca
 * `NoteSheet` açılır (okuma + düzenleme tek ekran). Çağıran en üstte çizer.
 */
export function NoteMarker({ cx, cy, onPress, accessibilityLabel }: NoteMarkerProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      style={{
        position: 'absolute',
        left: cx - NOTE_MARKER_HIT_DP / 2,
        top: cy - NOTE_MARKER_HIT_DP / 2,
        width: NOTE_MARKER_HIT_DP,
        height: NOTE_MARKER_HIT_DP,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        className="items-center justify-center bg-primary"
        style={{ width: NOTE_MARKER_VISIBLE_DP, height: NOTE_MARKER_VISIBLE_DP, borderRadius: NOTE_MARKER_VISIBLE_DP / 2 }}
      >
        <AppText variant="body" className="font-sans-bold text-[14px] leading-[16px] text-white">
          !
        </AppText>
      </View>
    </Pressable>
  );
}
