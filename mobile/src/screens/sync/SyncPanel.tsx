import { Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { useSyncStore } from '../../store/syncStore';
import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';
import { useSyncActions } from './useSyncActions';
import { useSyncLine } from './useSyncStatus';

interface SyncPanelProps {
  visible: boolean;
  onClose: () => void;
}

/** Düğme yüksekliği (`BackupPanelContent` ile aynı: 52). */
const BUTTON_HEIGHT = 52;

/**
 * Senkron paneli (Senkron K4c, contract §4): `BackupPanel` iskeleti (uygulama içi kutu, köşe 18, başlık şeridi +
 * kapatma). Route değil.
 */
export function SyncPanel({ visible, onClose }: SyncPanelProps) {
  const { width: screenWidth } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.customerFormBox);
  const line = useSyncLine();
  const awaiting = useSyncStore((state) => state.awaitingInitialUpload);
  const { syncing, disabled, syncNow, startInitialUpload } = useSyncActions();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible && (
        <View className="flex-1 items-center justify-center bg-black/40">
          <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: boxWidth, maxHeight: '85%' }}>
            <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
              <AppText variant="title">Senkron</AppText>
              <Pressable
                onPress={onClose}
                accessibilityLabel="Kapat"
                className="items-center justify-center rounded-xl border border-line"
                style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
              >
                <MaterialIcons name="close" size={22} className="text-text-secondary" />
              </Pressable>
            </View>
            <View className="gap-4 p-6">
              {line.text !== null && (
                <AppText variant="body" className="font-sans-bold text-[17px] text-text">
                  {line.text}
                </AppText>
              )}
              <Pressable
                onPress={awaiting ? startInitialUpload : syncNow}
                disabled={disabled}
                accessibilityLabel={awaiting ? 'Buluta Gönder' : 'Şimdi Gönder'}
                className={disabled ? 'items-center justify-center rounded-xl bg-primary/40' : 'items-center justify-center rounded-xl bg-primary'}
                style={{ height: BUTTON_HEIGHT }}
              >
                <AppText variant="body" className="font-sans-bold text-[17px] text-white">
                  {syncing ? 'Gönderiliyor…' : awaiting ? 'Buluta Gönder' : 'Şimdi Gönder'}
                </AppText>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </Modal>
  );
}
