import { Linking, Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { AUTH_ENABLED } from '../../remote/config';
import { usePushStore } from '../../store/pushStore';
import { TOUCH } from '../../theme/layout';
import { ToggleSwitch } from '../measurement/components/ToggleSwitch';
import { PERMISSION_DENIED_TEXT } from '../settings/NotificationsCard';
import { PUSH_TEXT } from './pushTexts';

/** `Bildirimler` anahtarı: telefonda dişli menüsünde, tablette Ayarlar > Bildirimler'de. Girişsiz derlemede yoktur. */
export function PushSwitch() {
  const choice = usePushStore((state) => state.choice);
  const permission = usePushStore((state) => state.permission);
  const registered = usePushStore((state) => state.registered);
  const busy = usePushStore((state) => state.busy);

  if (!AUTH_ENABLED) return null;

  const denied = choice === 'on' && permission === 'denied';
  const on = choice === 'on' && !denied;

  function toggle() {
    const store = usePushStore.getState();
    void (on ? store.disable() : store.enable());
  }

  return (
    <View className="gap-2 rounded-[14px] border border-line-softer bg-white px-4 py-3">
      <Pressable
        onPress={toggle}
        disabled={busy}
        accessibilityRole="switch"
        accessibilityLabel={PUSH_TEXT.switchLabel}
        accessibilityState={{ checked: on, disabled: busy }}
        className="flex-row items-center gap-3"
        style={{ minHeight: TOUCH.rowMin }}
      >
        <View className="min-w-0 flex-1">
          <AppText className="font-sans-bold text-[16px]">{PUSH_TEXT.switchLabel}</AppText>
          <AppText variant="subtitle">{PUSH_TEXT.cardBody}</AppText>
        </View>
        <ToggleSwitch on={on} />
      </Pressable>
      {on && !registered && !busy && <AppText variant="subtitle">{PUSH_TEXT.waiting}</AppText>}
      {denied && (
        <>
          <AppText className="font-sans-semibold text-[14px] text-eksik-dark">{PERMISSION_DENIED_TEXT}</AppText>
          <Pressable
            onPress={() => void Linking.openSettings()}
            accessibilityRole="button"
            accessibilityLabel={PUSH_TEXT.settings}
            className="items-center justify-center rounded-[10px] border border-eksik-border bg-eksik-bg-alt px-4"
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText className="font-sans-bold text-[14.5px] text-eksik-dark">{PUSH_TEXT.settings}</AppText>
          </Pressable>
        </>
      )}
    </View>
  );
}
