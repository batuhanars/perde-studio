import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { AppAlert } from '../../store/alertStore';
import { deviceText } from '../../lib/deviceLayout';
import type { SignInError } from '../../store/authStore';
import { useAuthStore } from '../../store/authStore';
import { useReportPinStore } from '../../store/reportPinStore';
import { AppText } from '../ui/AppText';
import { FormModal } from './FormModal';
import { PasswordField } from './PasswordField';

/** Parola doğrulama hatası → ekran metni. */
export function forgotPinErrorText(error: SignInError): string {
  switch (error) {
    case 'invalid_credentials':
      return 'Parola hatalı.';
    case 'network':
      return 'İnternet bağlantısı yok. PIN sıfırlamak için internet gerekir.';
    default:
      return 'Parola doğrulanamadı. Tekrar deneyin.';
  }
}

interface ForgotPinBoxProps {
  visible: boolean;
  onClose: () => void;
}

/** "PIN'i unuttum" (Teslim Revize BO): hesap parolası doğrulanınca Rapor PIN'i kalkar. */
export function ForgotPinBox({ visible, onClose }: ForgotPinBoxProps) {
  const verifyPassword = useAuthStore((state) => state.verifyPassword);
  const email = useAuthStore((state) => state.email);
  const clear = useReportPinStore((state) => state.clear);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setPassword('');
    setError(null);
    setBusy(false);
  }, [visible]);

  async function handleSave() {
    if (busy || password === '') return;
    setBusy(true);
    setError(null);
    try {
      const failure = await verifyPassword(password);
      if (failure !== null) {
        setError(forgotPinErrorText(failure));
        return;
      }
      await clear();
      onClose();
      AppAlert.alert('PIN kaldırıldı', deviceText('Yeni PIN’i Ayarlar > Hesap bölümünden koyabilirsiniz.', 'Yeni PIN’i hesap menüsünden koyabilirsiniz.'), [{ text: 'Tamam' }]);
    } catch (failure) {
      console.warn('PIN sıfırlanamadı', failure);
      setError('PIN kaldırılamadı. Tekrar deneyin.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormModal visible={visible} title="PIN’i Unuttum" onClose={onClose} onSave={() => void handleSave()} canSave={password !== '' && !busy} saveLabel="PIN’i Kaldır">
      <AppText variant="body" className="text-[15px] text-text-secondary">
        {`PIN’i kaldırmak için hesabınızın parolasını girin${email === null ? '' : ` (${email})`}.`}
      </AppText>
      <View className="gap-1.5">
        <AppText variant="label">Hesap Parolası</AppText>
        <PasswordField
          value={password}
          onChangeText={setPassword}
          returnKeyType="go"
          onSubmitEditing={() => void handleSave()}
          autoComplete="current-password"
          accessibilityLabel="Hesap Parolası"
        />
      </View>
      {error !== null && (
        <AppText variant="body" className="font-sans-semibold text-[15px] text-danger-fg" accessibilityRole="alert">
          {error}
        </AppText>
      )}
    </FormModal>
  );
}
