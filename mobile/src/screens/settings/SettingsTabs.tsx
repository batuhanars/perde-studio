import { Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { TOUCH } from '../../theme/layout';
import { type SettingsTabId, visibleSettingsTabs } from './settingsTabList';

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
            className={`items-center justify-center rounded-[9px] px-[18px] ${active ? 'bg-white' : ''}`}
            style={{ minHeight: TOUCH.buttonMin - 8 }}
          >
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
