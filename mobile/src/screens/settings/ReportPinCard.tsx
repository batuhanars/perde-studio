import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ForgotPinBox } from '../../components/shared/ForgotPinBox';
import { ActionIcon, type ActionName } from '../../components/ui/actionIcons';
import { AppText } from '../../components/ui/AppText';
import { deviceText } from '../../lib/deviceLayout';
import { useReportPinStore } from '../../store/reportPinStore';
import { TOUCH } from '../../theme/layout';
import { type ReportPinMode, ReportPinModal } from './ReportPinModal';

const PLACE = deviceText('tablette', 'telefonda');

/** Ayarlar → Hesap: Rapor PIN'i (Teslim Revize BO). İsteğe bağlı, yalnız bu tablet. */
export function ReportPinCard({ icon }: { icon?: ActionName }) {
  const status = useReportPinStore((state) => state.status);
  const load = useReportPinStore((state) => state.load);
  const [mode, setMode] = useState<ReportPinMode | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <View className="gap-4 rounded-[14px] border border-line-softer bg-white px-5 py-[18px]">
      <View className="gap-1">
        <View className="flex-row items-center gap-2">
          {icon !== undefined && <ActionIcon action={icon} size={20} className="text-primary" />}
          <AppText variant="title">Rapor PIN’i</AppText>
        </View>
        <AppText variant="body" className="text-[15px] text-text-secondary">
          {status === 'on'
            ? `Açık. Rapor ekranı her girişte 4 haneli PIN ister. Yalnız bu ${PLACE} geçerlidir.`
            : `Kapalı. PIN koyarsanız Rapor ekranı her girişte 4 haneli PIN ister. Yalnız bu ${PLACE} geçerlidir.`}
        </AppText>
      </View>
      {status === 'off' && (
        <View className="flex-row">
          <PinButton label="PIN Koy" onPress={() => setMode('set')} />
        </View>
      )}
      {status === 'on' && (
        <View className="flex-row flex-wrap items-center gap-3">
          <PinButton label="PIN’i Değiştir" onPress={() => setMode('change')} />
          <PinButton label="PIN’i Kaldır" onPress={() => setMode('remove')} />
          <Pressable onPress={() => setForgotOpen(true)} accessibilityRole="link" accessibilityLabel="PIN’i unuttum" className="px-2 py-2" hitSlop={8}>
            <AppText variant="body" className="font-sans-semibold text-[15px] text-primary-dark">
              PIN’i unuttum
            </AppText>
          </Pressable>
        </View>
      )}
      <ReportPinModal mode={mode} onClose={() => setMode(null)} />
      <ForgotPinBox visible={forgotOpen} onClose={() => setForgotOpen(false)} />
    </View>
  );
}

function PinButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="items-center justify-center rounded-xl border-[1.5px] border-primary-border bg-white px-6"
      style={{ height: TOUCH.fieldHeight }}
    >
      <AppText variant="body" className="font-sans-bold text-[17px] text-primary-dark">
        {label}
      </AppText>
    </Pressable>
  );
}
