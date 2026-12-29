import { Pressable, View } from 'react-native';

import { supplyStatusLabel, type SupplyStatus } from '@shared/domain/supplyStatus';
import { ActionIcon, type ActionName } from '../../components/ui/actionIcons';
import { AppText } from '../../components/ui/AppText';
import { TOUCH } from '../../theme/layout';
import type { SupplyOutcome } from './useSupplyMarking';

export const MARK_STATUSES: readonly SupplyStatus[] = ['ordered', 'in_production', 'in_shop'];

const MARK_ICONS: Partial<Record<SupplyStatus, ActionName>> = {
  ordered: 'markOrdered',
  in_production: 'markInProduction',
  in_shop: 'markInShop',
};

interface PanelButtonProps {
  icon?: ActionName;
  label: string;
  primary?: boolean;
  disabled: boolean;
  onPress: () => void;
}

function PanelButton({ icon, label, primary, disabled, onPress }: PanelButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`flex-row items-center justify-center gap-2 rounded-xl border px-4 ${primary ? 'border-primary bg-primary' : 'border-line-strong bg-white'} ${disabled ? 'opacity-50' : ''}`}
      style={{ minHeight: TOUCH.buttonMin }}
    >
      {icon !== undefined && <ActionIcon action={icon} className={primary ? 'text-white' : 'text-primary'} />}
      <AppText variant="body" className={`font-sans-bold text-[15px] ${primary ? 'text-white' : 'text-text'}`}>
        {label}
      </AppText>
    </Pressable>
  );
}

interface SupplyBottomPanelProps {
  outcome: SupplyOutcome | null;
  selectedCount: number;
  busy: boolean;
  onMark: (status: SupplyStatus) => void;
  onClear: () => void;
  onUndo: () => void;
  onDismiss: () => void;
}

/** Listenin altında sabit: sonuç mesajı (Geri Al) ve seçim çubuğu; uzun listede de görünür. */
export function SupplyBottomPanel({ outcome, selectedCount, busy, onMark, onClear, onUndo, onDismiss }: SupplyBottomPanelProps) {
  if (outcome === null && selectedCount === 0) return null;
  return (
    <View className="gap-2 border-t border-line bg-white px-6 py-3">
      {outcome?.warnings.map((warning) => (
        <AppText key={warning} variant="body" className="rounded-[10px] border border-eksik-border bg-eksik-bg-alt px-3 py-2 font-sans-semibold text-[14.5px] text-eksik-dark">
          {warning}
        </AppText>
      ))}
      {outcome !== null && (
        <View className="flex-row flex-wrap items-center justify-end gap-2">
          <AppText variant="body" className="min-w-[200px] flex-1 font-sans-semibold text-[15px] text-primary-dark">
            {outcome.done ?? ''}
          </AppText>
          {outcome.written.length > 0 && <PanelButton label="Geri Al" disabled={busy} onPress={onUndo} />}
          <PanelButton label="Kapat" disabled={false} onPress={onDismiss} />
        </View>
      )}
      {selectedCount > 0 && (
        <View className="flex-row flex-wrap items-center justify-end gap-2">
          <AppText variant="body" className="min-w-[160px] flex-1 font-sans-bold text-[16px] text-text">
            {`${selectedCount} ürün seçildi`}
          </AppText>
          {MARK_STATUSES.map((status) => (
            <PanelButton key={status} icon={MARK_ICONS[status]} label={supplyStatusLabel(status)} primary={status === 'in_shop'} disabled={busy} onPress={() => onMark(status)} />
          ))}
          <PanelButton label="Vazgeç" disabled={busy} onPress={onClear} />
        </View>
      )}
    </View>
  );
}
