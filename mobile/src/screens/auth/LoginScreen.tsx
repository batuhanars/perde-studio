import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';

import { SHOWS_PHONE_LAYOUT } from '../../lib/deviceLayout';
import { placeholder } from '../../lib/placeholder';
import { useFieldChain } from '../../components/shared/useFieldChain';
import { PasswordField } from '../../components/shared/PasswordField';
import { useKeyboardReveal } from '../../components/shared/useKeyboardReveal';
import { AppText } from '../../components/ui/AppText';
import { useAuthStore } from '../../store/authStore';
import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';
import { signInErrorText } from './authTexts';
import { PasswordResetForm } from './PasswordResetForm';

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';
/** Marka rozetinin ekranın kısa kenarına oranı (piksel sabiti yok, kural 7); telefonda oran büyür, yoksa rozet küçük kalır. */
const BADGE_RATIO = SHOWS_PHONE_LAYOUT ? 0.28 : 0.12;

/**
 * Giriş ekranı (Kimlik K2, contract §7.2). Alt metin ve kayıt bağlantısı yok (kayıt web'de, kural 6).
 * "Parolamı unuttum" (Tablet W5b §4) aynı ekranda ayrı bir görünüm açar (`PasswordResetForm`), yeni rota yok. İstek sürerken düğme pasif,
 * çift dokunma ikinci istek atmaz. Yerleşim oranlıdır, dar ekranda bozulmaz.
 */
export function LoginScreen() {
  const signIn = useAuthStore((state) => state.signIn);
  const { width, height } = useWindowDimensions();
  const boxWidth = clampWidth(width, LAYOUT.customerFormBox);
  const badgeSize = Math.min(width, height) * BADGE_RATIO;
  const { keyboardHeight, scrollProps } = useKeyboardReveal();
  const chain = useFieldChain(2);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  const canSubmit = email.trim() !== '' && password !== '' && !busy;

  async function handleSubmit() {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      const result = await signIn(email.trim(), password);
      if (!result.ok) setError(signInErrorText(result.error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="flex-1 bg-page" style={{ paddingBottom: keyboardHeight }}>
      <ScrollView {...scrollProps} keyboardShouldPersistTaps="handled" contentContainerClassName="flex-grow items-center justify-center py-8">
        <View className="items-center gap-6" style={{ width: boxWidth }}>
          <Image source={require('../../../assets/brand/badge.png')} accessible={false} resizeMode="contain" style={{ width: badgeSize, height: badgeSize }} />
          <View className="w-full gap-4 rounded-[18px] bg-surface-raised p-6">
            {resetOpen ? (
              <PasswordResetForm initialEmail={email} onBack={() => setResetOpen(false)} />
            ) : (
              <>
            <AppText variant="title" className="text-[22px]">
              Giriş Yap
            </AppText>

            <View className="gap-1.5">
              <AppText variant="label">E-posta</AppText>
              <TextInput
                allowFontScaling={false}
                {...chain.field(0)}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                accessibilityLabel="E-posta"
                {...placeholder('ornek@firma.com')}
                className={FIELD_CLASS}
                style={{ height: TOUCH.fieldHeight }}
              />
            </View>

            <View className="gap-1.5">
              <AppText variant="label">Parola</AppText>
              <PasswordField
                {...chain.field(1)}
                returnKeyType="go"
                onSubmitEditing={handleSubmit}
                value={password}
                onChangeText={setPassword}
                autoComplete="current-password"
                accessibilityLabel="Parola"
                {...placeholder('Parolanız')}
              />
            </View>

            <Pressable onPress={() => setResetOpen(true)} accessibilityRole="link" accessibilityLabel="Parolamı unuttum" className="self-start py-1" hitSlop={8}>
              <AppText variant="body" className="font-sans-semibold text-[15px] text-primary-dark">
                Parolamı unuttum
              </AppText>
            </Pressable>

            {error !== null && (
              <AppText variant="body" className="font-sans-semibold text-[15px] text-danger-fg" accessibilityRole="alert">
                {error}
              </AppText>
            )}

            <Pressable
              onPress={handleSubmit}
              disabled={!canSubmit}
              accessibilityLabel="Giriş Yap"
              className={`flex-row items-center justify-center gap-2 rounded-xl ${canSubmit ? 'bg-primary' : 'bg-primary/40'}`}
              style={{ minHeight: TOUCH.buttonMin }}
            >
              {busy && <ActivityIndicator color="#FFFFFF" />}
              <AppText variant="body" className="font-sans-bold text-[17px] text-white">
                Giriş Yap
              </AppText>
            </Pressable>
              </>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
