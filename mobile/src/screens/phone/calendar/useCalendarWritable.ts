import { AUTH_ENABLED } from '../../../remote/config';
import { useAccountReadOnly } from '../../../store/authStore';

/** Takvime yazan düğmeler çizilsin mi (salt okunur hesapta ve girişsiz derlemede hayır). */
export function useCalendarWritable(): boolean {
  return !useAccountReadOnly() && AUTH_ENABLED;
}
