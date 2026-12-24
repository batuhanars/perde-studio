import { useState } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { PinPad, pinCheckText } from '../../components/shared/PinPad';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { useReportPinStore } from '../../store/reportPinStore';
import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';

export type ReportPinMode = 'set' | 'change' | 'remove';
type Step = 'current' | 'next' | 'repeat';

const MODE_TITLE: Record<ReportPinMode, string> = { set: 'Rapor PIN’i Koy', change: 'PIN’i Değiştir', remove: 'PIN’i Kaldır' };
const STEP_TITLE: Record<Step, string> = { current: 'Şimdiki PIN', next: 'Yeni PIN', repeat: 'Yeni PIN (tekrar)' };
export const PIN_MISMATCH_TEXT = 'İki PIN aynı değil. Yeniden girin.';

interface ReportPinModalProps {
  /** `null` = kapalı. */
  mode: ReportPinMode | null;
  onClose: () => void;
}

/** PIN koy / değiştir / kaldır (Teslim Revize BO). Değiştirme ve kaldırma önce şimdiki PIN'i sorar. */
export function ReportPinModal({ mode, onClose }: ReportPinModalProps) {
  return (
    <Modal visible={mode !== null} transparent animationType="fade" onRequestClose={onClose}>
      {mode !== null && <ReportPinBox mode={mode} onClose={onClose} />}
    </Modal>
  );
}

/** Her açılışta yeniden kurulur: adım ve yazılan PIN bir önceki açılıştan kalmaz. */
export function ReportPinBox({ mode, onClose }: { mode: ReportPinMode; onClose: () => void }) {
  const { width } = useWindowDimensions();
  const { setPin, verify, clear } = useReportPinStore.getState();
  const [step, setStep] = useState<Step>(mode === 'set' ? 'next' : 'current');
  const [draft, setDraft] = useState('');

  async function complete(pin: string): Promise<string | null> {
    if (step === 'current') {
      const failure = pinCheckText(await verify(pin));
      if (failure !== null) return failure;
      if (mode === 'remove') {
        await clear();
        onClose();
      } else setStep('next');
      return null;
    }
    if (step === 'next') {
      setDraft(pin);
      setStep('repeat');
      return null;
    }
    if (pin !== draft) {
      setStep('next');
      return PIN_MISMATCH_TEXT;
    }
    await setPin(pin);
    onClose();
    return null;
  }

  return (
    <View className="flex-1 items-center justify-center bg-black/40">
      <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: clampWidth(width, LAYOUT.customerFormBox), maxHeight: '94%' }}>
        <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
          <AppText variant="title">{MODE_TITLE[mode]}</AppText>
          <Pressable
            onPress={onClose}
            accessibilityLabel="Kapat"
            className="items-center justify-center rounded-xl border border-line"
            style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
          >
            <MaterialIcons name="close" size={22} className="text-text-secondary" />
          </Pressable>
        </View>
        <ScrollView style={{ flexShrink: 1 }} contentContainerClassName="items-center p-6">
          <PinPad title={STEP_TITLE[step]} onComplete={complete} />
        </ScrollView>
      </View>
    </View>
  );
}
