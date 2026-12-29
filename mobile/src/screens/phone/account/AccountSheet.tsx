import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { collectDeviceInfo } from '../../../remote/deviceInfo';
import { useAccountReadOnly, useAuthStore } from '../../../store/authStore';
import { PushSwitch } from '../../notifications/PushSwitch';
import { PasswordFormBox } from '../../settings/PasswordFormBox';
import { ReportPinCard } from '../../settings/ReportPinCard';
import { useSignOut } from '../../settings/useSignOut';
import { BottomSheet } from '../BottomSheet';
import { ClausesSheet } from '../contract/ClausesSheet';
import { PhoneButton } from '../PhoneButton';
import { AccountReminder } from './AccountReminder';
import { AccountSync } from './AccountSync';

/** Hesap menüsü (alttan): kişi, senkron, hatırlatma, Rapor PIN'i, sözleşme metni, parola, sürüm, Çıkış Yap. */
export function AccountSheet({ onClose }: { onClose: () => void }) {
  const status = useAuthStore((state) => state.status);
  const email = useAuthStore((state) => state.email);
  const accountReadOnly = useAccountReadOnly();
  const [clausesOpen, setClausesOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const { busy, signOut } = useSignOut();

  // Form menünün üstüne değil yerine açılır; dar ekranda üst üste iki pencere durmaz.
  if (clausesOpen) return <ClausesSheet onClose={() => setClausesOpen(false)} />;
  if (passwordOpen) return <PasswordFormBox visible onClose={() => setPasswordOpen(false)} />;

  return (
    <BottomSheet title={status?.fullName || email || 'Hesap'} onClose={onClose}>
      <View>
        {status !== null && <AppText variant="subtitle">{status.companyName}</AppText>}
        {email !== null && <AppText variant="subtitle">{email}</AppText>}
      </View>
      <AccountSync />
      <PushSwitch />
      <AccountReminder />
      <ReportPinCard icon="reportPin" />
      {!accountReadOnly && <PhoneButton icon="contract" label="Sözleşme Metni" tone="outline" onPress={() => setClausesOpen(true)} />}
      <PhoneButton icon="password" label="Parolayı Değiştir" tone="outline" onPress={() => setPasswordOpen(true)} />
      <PhoneButton icon="signOut" label="Çıkış Yap" tone="danger" disabled={busy} onPress={() => void signOut()} />
      <AppText variant="subtitle" className="text-center">{`Sürüm ${collectDeviceInfo().appVersion}`}</AppText>
    </BottomSheet>
  );
}
