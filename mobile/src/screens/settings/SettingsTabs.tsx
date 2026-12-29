import { Pressable, View } from 'react-native';

import { ActionIcon, type ActionName, useRoomForIcons } from '../../components/ui/actionIcons';
import { AppText } from '../../components/ui/AppText';
import { TOUCH } from '../../theme/layout';
import { type SettingsTabId, visibleSettingsTabs } from './settingsTabList';

const TAB_ICONS: Record<SettingsTabId, ActionName> = {
  pleat: 'pleatTypes',
  variants: 'variants',
  allowance: 'allowance',
  contract: 'contract',
  notifications: 'reminder',
  account: 'account',
};

interface SettingsTabsProps {
  selected: SettingsTabId;
  onSelect: (id: SettingsTabId) => void;
}

/**
 * Firma kartının İÇİNDEki sekme çubuğu (PDF Belge B-l). Görsel: tasarımdaki
 * Belge Önizleme anahtarı (dc.html `docTab`): `#F1F4F4` zemin, `#DFE5E6` kenar;
 * seçili sekme beyaz zemin + teal yazı. Dokunma hedefi `TOUCH.buttonMin`.
 */
export function SettingsTabs({ selected, onSelect }: SettingsTabsProps) {
  const withIcons = useRoomForIcons();
  return (
    <View className="flex-row flex-wrap gap-1 self-start rounded-xl border border-line-soft bg-surface-alt p-1" accessibilityRole="tablist">
      {visibleSettingsTabs().map((tab) => {
        const active = tab.id === selected;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onSelect(tab.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
            className={`flex-row items-center justify-center gap-1.5 rounded-[9px] px-[18px] ${active ? 'bg-white' : ''}`}
            style={{ minHeight: TOUCH.buttonMin - 8 }}
          >
            {withIcons && <ActionIcon action={TAB_ICONS[tab.id]} className={active ? 'text-primary' : 'text-text-secondary'} />}
            <AppText
              variant="body"
              className={`font-sans-bold text-[15.5px] ${active ? 'text-primary' : 'text-text-secondary'}`}
            >
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
