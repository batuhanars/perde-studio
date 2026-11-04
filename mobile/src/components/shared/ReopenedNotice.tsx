import { View } from 'react-native';

import { AppText } from '../ui/AppText';

/**
 * İmzalar kalarak yeniden açılma uyarısı (Teslim Revize P3): kehribar şerit. Metni
 * `contractReopenNotice` üretir; çağıran `null` ise hiç çizmez. Sipariş Özeti'nde tam
 * genişlik şerit (`strip`), sözleşme ekranında durum kutusunun altında kutu.
 */
export function ReopenedNotice({ text, strip = false }: { text: string; strip?: boolean }) {
  return (
    <View
      className={`border-eksik-border bg-eksik-bg-alt ${strip ? 'border-b px-5 py-2' : 'rounded-xl border px-4 py-3'}`}
      accessibilityLabel="İmzadan sonra düzenlemeye açıldı"
    >
      <AppText variant="body" className="font-sans-semibold text-[14.5px] text-eksik-dark">
        {text}
      </AppText>
    </View>
  );
}
