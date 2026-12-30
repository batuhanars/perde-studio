import { Pressable } from 'react-native';

import { ActionIcon, type ActionName } from '../../components/ui/actionIcons';

import { AppText } from '../../components/ui/AppText';
import { TOUCH } from '../../theme/layout';

type Tone = 'primary' | 'outline' | 'dashed' | 'danger';

const TONE_CLASS: Record<Tone, { box: string; text: string }> = {
  primary: { box: 'bg-primary', text: 'text-white' },
  outline: { box: 'border-[1.5px] border-line-strong bg-white', text: 'text-text' },
  dashed: { box: 'border-[1.5px] border-dashed border-add-border bg-add-bg', text: 'text-primary' },
  danger: { box: 'border border-danger-border bg-danger-bg', text: 'text-danger-fg' },
};

interface PhoneButtonProps {
  label: string;
  onPress: () => void;
  tone?: Tone;
  disabled?: boolean;
  /** Yan yana düğmelerde genişliği eşit paylaşır. */
  grow?: boolean;
  /** Üç düğme yan yana sığsın diye dar pay ve küçük yazı. */
  compact?: boolean;
  /** Yazının solunda; dar (`compact`) düğmede verilmez. */
  icon?: ActionName;
  /** Uzun yazı kesilmesin, iki satıra insin. */
  wrap?: boolean;
}

export function PhoneButton({ label, onPress, tone = 'primary', disabled = false, grow = false, compact = false, icon, wrap = false }: PhoneButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={`flex-row items-center gap-2 justify-center rounded-xl ${compact ? 'px-1' : 'px-4'} ${wrap ? 'py-2' : ''} ${TONE_CLASS[tone].box} ${grow ? 'flex-1' : ''} ${disabled ? 'opacity-40' : ''}`}
      style={{ minHeight: TOUCH.buttonMin }}
    >
      {icon !== undefined && <ActionIcon action={icon} className={TONE_CLASS[tone].text} />}
      <AppText numberOfLines={wrap ? 2 : 1} className={`shrink text-center font-sans-bold ${compact ? 'text-[14px]' : 'text-[16px]'} ${TONE_CLASS[tone].text}`}>
        {label}
      </AppText>
    </Pressable>
  );
}
