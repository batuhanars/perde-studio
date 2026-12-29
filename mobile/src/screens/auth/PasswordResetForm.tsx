import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { placeholder } from '../../lib/placeholder';
import { AppText } from '../../components/ui/AppText';
import { useAuthStore } from '../../store/authStore';
import { TOUCH } from '../../theme/layout';
import { cooldownSecondsLeft, PASSWORD_RESET_COOLDOWN_SECONDS, passwordResetResultText } from './authTexts';

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';
const TICK_MS = 1000;

interface PasswordResetFormProps {
  /** Giriş ekranındaki e-posta; alan bununla dolu açılır. */
  initialEmail: string;
  onBack: () => void;
}

/**
 * Parolamı unuttum görünümü (Tablet W5b §4): giriş kutusunun içinde, ayrı rota yok. Sonuç metni sunucunun
 * "hesap var mı" bilgisini sızdırmaz (`sent` iki durumda da aynı). Gönderimden sonra 60 sn tekrar gönderme beklemesi.
 */
export function PasswordResetForm({ initialEmail, onBack }: PasswordResetFormProps) {
  const requestPasswordReset = useAuthStore((state) => state.requestPasswordReset);
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const secondsLeft = cooldownSecondsLeft(cooldownUntil, now);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const canSubmit = email.trim() !== '' && !busy && secondsLeft === 0;

  async function handleSubmit() {
    if (!canSubmit) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await requestPasswordReset(email.trim());
      setMessage({ text: passwordResetResultText(result), ok: result === 'sent' });
      if (result === 'sent' || result === 'rate_limited') {
        const at = Date.now();
        setNow(at);
        setCooldownUntil(at + PASSWORD_RESET_COOLDOWN_SECONDS * 1000);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-4">
      <AppText variant="title" className="text-[22px]">
        Parolamı unuttum
      </AppText>

      <View className="gap-1.5">
        <AppText variant="label">E-posta</AppText>
        <TextInput
          allowFontScaling={false}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          returnKeyType="send"
          onSubmitEditing={handleSubmit}
          accessibilityLabel="E-posta"
          {...placeholder('ornek@firma.com')}
          className={FIELD_CLASS}
          style={{ height: TOUCH.fieldHeight }}
        />
      </View>

      {message !== null && (
        <AppText
          variant="body"
          className={`font-sans-semibold text-[15px] ${message.ok ? 'text-primary-dark' : 'text-danger-fg'}`}
          accessibilityRole="alert"
        >
          {message.text}
        </AppText>
      )}

      <Pressable
        onPress={handleSubmit}
        disabled={!canSubmit}
        accessibilityLabel="Sıfırlama Bağlantısı Gönder"
        className={`flex-row items-center justify-center gap-2 rounded-xl ${canSubmit ? 'bg-primary' : 'bg-primary/40'}`}
        style={{ minHeight: TOUCH.buttonMin }}
      >
        {busy && <ActivityIndicator color="#FFFFFF" />}
        <AppText variant="body" className="font-sans-bold text-[17px] text-white">
          {secondsLeft > 0 ? `Sıfırlama Bağlantısı Gönder (${secondsLeft})` : 'Sıfırlama Bağlantısı Gönder'}
        </AppText>
      </Pressable>

      <Pressable onPress={onBack} accessibilityRole="link" accessibilityLabel="Girişe dön" className="self-start py-1" hitSlop={8}>
        <AppText variant="body" className="font-sans-semibold text-[15px] text-primary-dark">
          Girişe dön
        </AppText>
      </Pressable>
    </View>
  );
}
