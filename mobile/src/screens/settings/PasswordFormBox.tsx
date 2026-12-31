import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { AppAlert } from '../../store/alertStore';
import { FormModal } from '../../components/shared/FormModal';
import { PasswordField } from '../../components/shared/PasswordField';
import { useFieldChain } from '../../components/shared/useFieldChain';
import { AppText } from '../../components/ui/AppText';
import { useAuthStore } from '../../store/authStore';
import { canSubmitPasswordChange, PASSWORD_CHANGED_TEXT, passwordChangeErrorText, passwordMismatchError } from './passwordChange';

interface PasswordFormBoxProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * "Parolayı Değiştir" formu (Kimlik K2, contract §8): Yeni Parola + tekrar.
 * Alanlar eşit değilse istek atılmaz; sunucu hatası kutuyu açık tutar ve
 * alanların altında tek satır gösterir. Başarıda kutu kapanır.
 */
export function PasswordFormBox({ visible, onClose }: PasswordFormBoxProps) {
  const changePassword = useAuthStore((state) => state.changePassword);
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const chain = useFieldChain(2);

  useEffect(() => {
    if (!visible) return;
    setNext('');
    setRepeat('');
    setError(null);
    setBusy(false);
  }, [visible]);

  async function handleSave() {
    if (busy || !canSubmitPasswordChange(next, repeat)) return;
    const mismatch = passwordMismatchError(next, repeat);
    if (mismatch !== null) {
      setError(mismatch);
      return;
    }
    setBusy(true);
    setError(null);
    const failure = await changePassword(next);
    setBusy(false);
    if (failure !== null) {
      setError(passwordChangeErrorText(failure));
      return;
    }
    onClose();
    AppAlert.alert(PASSWORD_CHANGED_TEXT);
  }

  return (
    <FormModal visible={visible} title="Parolayı Değiştir" onClose={onClose} onSave={handleSave} canSave={canSubmitPasswordChange(next, repeat) && !busy}>
      <View className="gap-1.5">
        <AppText variant="label">Yeni Parola</AppText>
        <PasswordField
          {...chain.field(0)}
          value={next}
          onChangeText={setNext}
          autoComplete="new-password"
          accessibilityLabel="Yeni Parola"
        />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Yeni Parola (Tekrar)</AppText>
        <PasswordField
          {...chain.field(1)}
          returnKeyType="go"
          onSubmitEditing={handleSave}
          value={repeat}
          onChangeText={setRepeat}
          autoComplete="new-password"
          accessibilityLabel="Yeni Parola (Tekrar)"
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
