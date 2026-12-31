import { Modal, Pressable, ScrollView, View } from 'react-native';

import { answerAlert, backButtonOf, useAlertStore, type AlertButton } from '../../store/alertStore';
import { TOUCH } from '../../theme/layout';
import { AppText } from '../ui/AppText';

const BOX_MAX_WIDTH = 440;
/** İki düğmeden fazlası ya da uzun yazı yan yana sığmaz, alt alta dizilir. */
const ROW_TEXT_LIMIT = 13;

const BUTTON_CLASS: Record<NonNullable<AlertButton['style']>, { box: string; text: string }> = {
  default: { box: 'bg-primary', text: 'text-white' },
  cancel: { box: 'border-[1.5px] border-line-strong bg-white', text: 'text-text' },
  destructive: { box: 'bg-danger-fg', text: 'text-white' },
};

/** Onay ve uyarı kutusunun yeri; kökte bir kez. Açık pencerelerin üstüne çıkar, boşluğa dokunma kapatmaz. */
export function AlertHost() {
  const current = useAlertStore((state) => state.queue[0]);
  if (current === undefined) return null;
  const { id, title, message, buttons } = current;
  const inRow = buttons.length === 2 && buttons.every((button) => button.text.length <= ROW_TEXT_LIMIT);
  // Alt alta dizilince asıl iş üstte, Vazgeç en altta.
  const shown = inRow ? buttons : [...buttons.filter((button) => button.style !== 'cancel'), ...buttons.filter((button) => button.style === 'cancel')];

  function goBack() {
    const button = backButtonOf(buttons);
    if (button !== undefined) answerAlert(id, button);
  }

  return (
    <Modal key={id} transparent visible animationType="fade" onRequestClose={goBack}>
      <View className="flex-1 items-center justify-center bg-black/40 px-6">
        <View
          accessibilityViewIsModal
          accessibilityRole="alert"
          className="w-full gap-5 overflow-hidden rounded-[18px] bg-white p-5"
          style={{ maxWidth: BOX_MAX_WIDTH, maxHeight: '85%' }}
        >
          <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 8 }}>
            <AppText className="font-sans-bold text-[19px]">{title}</AppText>
            {message !== undefined && message !== '' && <AppText className="text-[16px] text-text-secondary">{message}</AppText>}
          </ScrollView>
          <View className={inRow ? 'flex-row gap-3' : 'gap-2.5'}>
            {shown.map((button) => {
              const look = BUTTON_CLASS[button.style ?? 'default'];
              return (
                <Pressable
                  key={button.text}
                  onPress={() => answerAlert(id, button)}
                  accessibilityRole="button"
                  accessibilityLabel={button.text}
                  className={`items-center justify-center rounded-xl px-4 py-2 ${inRow ? 'flex-1' : ''} ${look.box}`}
                  style={{ minHeight: TOUCH.buttonMin }}
                >
                  <AppText className={`text-center font-sans-bold text-[16px] ${look.text}`}>{button.text}</AppText>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}
