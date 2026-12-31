import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { liveClauses } from '@shared/domain/contractClause';
import { AppText } from '../../../components/ui/AppText';
import { AUTH_ENABLED } from '../../../remote/config';
import { collectDeviceInfo } from '../../../remote/deviceInfo';
import { useAuthStore } from '../../../store/authStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { usePushStore } from '../../../store/pushStore';
import { useReportPinStore } from '../../../store/reportPinStore';
import { PasswordFormBox } from '../../settings/PasswordFormBox';
import { useSignOut } from '../../settings/useSignOut';
import { PhoneSubPage } from '../PhoneSubPage';
import { catalogRowValue, notificationsRowValue, pinRowValue, priceRowValue } from './settingsSummary';
import { SettingsGroup, SettingsRow } from './SettingsRow';
import { SyncRow } from './SyncRow';

/** Telefonun Ayarlar sayfası: kim, senkron, işletme, uygulama ve hesap satırları. */
export function PhoneSettingsScreen() {
  const router = useRouter();
  const status = useAuthStore((state) => state.status);
  const email = useAuthStore((state) => state.email);
  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const allowance = useCatalogStore((state) => state.settings.fabricAllowanceCm);
  const clauses = useCatalogStore((state) => state.contractClauses);
  const pushChoice = usePushStore((state) => state.choice);
  const pushPermission = usePushStore((state) => state.permission);
  const pinStatus = useReportPinStore((state) => state.status);
  const loadPin = useReportPinStore((state) => state.load);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const { busy, signOut } = useSignOut();

  useEffect(() => {
    void loadPin();
  }, [loadPin]);

  const person = [status?.fullName, email].filter(Boolean).join(', ');
  const clauseCount = liveClauses(clauses).length;

  return (
    <PhoneSubPage title="Ayarlar">
      {(status !== null || person !== '') && (
        <View>
          {status !== null && <AppText className="font-sans-bold text-[18px]">{status.companyName}</AppText>}
          {person !== '' && <AppText variant="subtitle">{person}</AppText>}
        </View>
      )}
      <SyncRow />

      <SettingsGroup title="İşletme">
        <SettingsRow icon="storefront" label="Firma Bilgileri" onPress={() => router.push('/settings/shop' as never)} />
        <SettingsRow icon="inventory-2" label="Katalog" value={catalogRowValue(fabrics)} onPress={() => router.push('/catalog')} />
        <SettingsRow icon="sell" label="Pile, Pay ve Türler" value={priceRowValue(pleatTypes, allowance)} onPress={() => router.push('/settings/price' as never)} />
        <SettingsRow
          icon="description"
          label="Sözleşme Metni"
          value={clauseCount === 0 ? null : `${clauseCount} madde`}
          onPress={() => router.push('/settings/contract' as never)}
        />
        <SettingsRow icon="people-outline" label="Müşteriler" onPress={() => router.push('/jobs/customers')} />
        <SettingsRow icon="folder-open" label="Arşiv" onPress={() => router.push('/archive')} />
      </SettingsGroup>

      <SettingsGroup title="Uygulama">
        <SettingsRow
          icon="notifications"
          label="Bildirimler"
          // Girişsiz derlemede anlık bildirim yok; satır yalnız teslim hatırlatmasını açar.
          value={AUTH_ENABLED ? notificationsRowValue(pushChoice, pushPermission) : null}
          onPress={() => router.push('/settings/notifications' as never)}
        />
        <SettingsRow icon="lock" label="Rapor PIN’i" value={pinRowValue(pinStatus)} onPress={() => router.push('/settings/report-pin' as never)} />
      </SettingsGroup>

      <SettingsGroup title="Hesap">
        <SettingsRow icon="vpn-key" label="Parolayı Değiştir" onPress={() => setPasswordOpen(true)} />
        <SettingsRow icon="logout" label="Çıkış Yap" danger disabled={busy} onPress={() => void signOut()} />
      </SettingsGroup>

      <AppText variant="subtitle" className="text-center">{`Sürüm ${collectDeviceInfo().appVersion}`}</AppText>
      {passwordOpen && <PasswordFormBox visible onClose={() => setPasswordOpen(false)} />}
    </PhoneSubPage>
  );
}
