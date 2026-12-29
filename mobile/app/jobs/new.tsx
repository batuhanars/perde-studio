import { Redirect } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../../src/lib/deviceLayout';
import { NewJobScreen } from '../../src/screens/phone/newJob/NewJobScreen';
import { useAccountReadOnly } from '../../src/store/authStore';

/** Telefonda "Yeni İş". Tablet düzeninde bu yol yoktur; salt okunur hesap iş açamaz. */
export default function NewJob() {
  const readOnly = useAccountReadOnly();
  if (!SHOWS_PHONE_LAYOUT || readOnly) return <Redirect href="/customers" />;
  return <NewJobScreen />;
}
