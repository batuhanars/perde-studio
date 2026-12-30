import { Pressable, View } from 'react-native';

import { INSTALLATION_ENTRY_TEXT, type InstallationJob } from '@shared/domain/installation';
import { EditHoldStrip } from '../../components/shared/EditHoldStrip';
import { AppText } from '../../components/ui/AppText';
import { TOUCH } from '../../theme/layout';
import { PhoneButton } from '../phone/PhoneButton';

interface InstallationJobFieldProps {
  jobs: readonly InstallationJob[];
  selected: InstallationJob | null;
  onSelect: (orderId: string) => void;
  /** Açık iş yoksa kayıt "Diğer" olarak girilir. */
  onAddAsOther: () => void;
}

/** Montajın yazılacağı iş (TM1 §2). */
export function InstallationJobField({ jobs, selected, onSelect, onAddAsOther }: InstallationJobFieldProps) {
  if (jobs.length === 0) {
    return (
      <View className="gap-2">
        <AppText variant="subtitle">{INSTALLATION_ENTRY_TEXT.noOpenJob}</AppText>
        <PhoneButton label={INSTALLATION_ENTRY_TEXT.addAsOther} tone="outline" onPress={onAddAsOther} />
      </View>
    );
  }
  return (
    <View className="gap-2">
      <AppText variant="label">{INSTALLATION_ENTRY_TEXT.job}</AppText>
      {jobs.map((job) => {
        const active = job.orderId === selected?.orderId;
        return (
          <Pressable
            key={job.orderId}
            onPress={() => onSelect(job.orderId)}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            className={`justify-center rounded-xl border-[1.5px] px-4 py-2 ${active ? 'border-primary bg-primary-light' : 'border-line-strong bg-white'}`}
            style={{ minHeight: TOUCH.fieldHeight }}
          >
            <AppText className="font-sans-bold text-[15.5px]">{job.label}</AppText>
            {job.current !== null && <AppText variant="subtitle">{job.current}</AppText>}
          </Pressable>
        );
      })}
      {selected !== null && selected.current !== null && (
        <AppText className="font-sans-semibold text-[14px] text-eksik-dark">{INSTALLATION_ENTRY_TEXT.willReplace}</AppText>
      )}
      {selected !== null && <EditHoldStrip orderId={selected.orderId} />}
    </View>
  );
}
