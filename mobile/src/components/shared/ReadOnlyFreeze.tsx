import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useAccountReadOnly } from '../../store/authStore';

/**
 * Salt okunur hesapta (Tablet W5b) içindeki form ve düğmeleri pasifleştirir: dokunma geçmez, görünüm soluklaşır, değerler
 * okunur kalır. Hesap salt okunur değilse çocukları olduğu gibi çizer. Ayrı uyarı penceresi yok, üstteki şerit yeterli.
 * Asıl koruma store'dadır (`guardWrites`); bu yalnız "dokundum ama olmadı" yaşatmamak içindir.
 */
export function ReadOnlyFreeze({ children }: { children: ReactNode }) {
  const readOnly = useAccountReadOnly();
  if (!readOnly) return <>{children}</>;
  return (
    <View pointerEvents="none" style={{ opacity: 0.6 }}>
      {children}
    </View>
  );
}
