import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { useAuthStore } from '../../store/authStore';
import { checkSignOutAllowed, performSignOut } from '../../store/signOut';
import { TOUCH } from '../../theme/layout';
import { PasswordFormBox } from './PasswordFormBox';
import { SIGN_OUT_CONFIRM_BODY, SIGN_OUT_CONFIRM_TITLE, SIGN_OUT_FAILED_TEXT, SIGN_OUT_OK_BUTTON, signOutBlockText } from './signOutTexts';

/**
 * Ayarlar → Hesap sekmesi (Kimlik K2, contract §8): ad soyad, e-posta, firma
 * adı (salt okunur) ve "Parolayı Değiştir". Çıkış Yap yok (senkron gelmeden
 * çıkış yerel veriyi sahipsiz bırakır). Yalnız derleme anahtarı açıkken sekme
 * listesinde görünür.
 */
export function AccountCard() {
  const status = useAuthStore((state) => state.status);
  const email = useAuthStore((state) => state.email);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSignOut() {
    if (busy) return;
    setBusy(true);
    let block: Awaited<ReturnType<typeof checkSignOutAllowed>>;
    try {
      block = await checkSignOutAllowed();
    } catch {
      setBusy(false);
      Alert.alert(SIGN_OUT_FAILED_TEXT, undefined, [{ text: SIGN_OUT_OK_BUTTON }]);
      return;
    }
    setBusy(false);
    if (block !== null) {
      Alert.alert(signOutBlockText(block), undefined, [{ text: SIGN_OUT_OK_BUTTON }]);
      return;
    }
    Alert.alert(SIGN_OUT_CONFIRM_TITLE, SIGN_OUT_CONFIRM_BODY, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Çıkış Yap',
        style: 'destructive',
        onPress: () => {
          void confirmSignOut();
        },
      },
    ]);
  }

  async function confirmSignOut() {
    setBusy(true);
    const result = await performSignOut();
    if (result.ok) return; // kabuk sökülür, giriş ekranı gelir
    setBusy(false);
    Alert.alert(result.reason === 'failed' ? SIGN_OUT_FAILED_TEXT : signOutBlockText(result.reason), undefined, [
      { text: SIGN_OUT_OK_BUTTON },
    ]);
  }

  return (
    <View className="gap-4 rounded-[14px] border border-line-softer bg-white px-5 py-[18px]">
      <AppText variant="title">Hesap</AppText>

      <View className="gap-3">
        <InfoRow label="Ad Soyad" value={status?.fullName ?? '—'} />
        <InfoRow label="E-posta" value={email ?? '—'} />
        <InfoRow label="Firma" value={status?.companyName ?? '—'} />
      </View>

      <Pressable
        onPress={() => setFormOpen(true)}
        accessibilityLabel="Parolayı Değiştir"
        className="items-center justify-center self-start rounded-xl border-[1.5px] border-primary-border bg-white px-6"
        style={{ height: TOUCH.fieldHeight }}
      >
        <AppText variant="body" className="font-sans-bold text-[17px] text-primary-dark">
          Parolayı Değiştir
        </AppText>
      </Pressable>

      <Pressable
        onPress={() => void handleSignOut()}
        disabled={busy}
        accessibilityLabel="Çıkış Yap"
        className="items-center justify-center self-start rounded-xl border-[1.5px] border-danger-border bg-danger-bg px-6"
        style={{ height: TOUCH.fieldHeight, opacity: busy ? 0.6 : 1 }}
      >
        <AppText variant="body" className="font-sans-bold text-[17px] text-danger-fg">
          Çıkış Yap
        </AppText>
      </Pressable>

      <PasswordFormBox visible={formOpen} onClose={() => setFormOpen(false)} />
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="gap-0.5">
      <AppText variant="label">{label}</AppText>
      <AppText variant="body" className="font-sans-medium text-[17px]">
        {value}
      </AppText>
    </View>
  );
}
