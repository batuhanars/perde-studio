import { Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';
import { BackupPanelContent } from './components/BackupPanelContent';
import { useBackupActions } from './useBackupActions';

interface BackupPanelProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Yedekleme paneli (contract §6b, Y7): `NewCustomerBox` iskeleti — uygulama
 * içi kutu, köşe 18, başlık şeridi + 48x48 kapatma. Route değil. Sistem
 * `Alert`leri `useBackupActions`ta.
 */
export function BackupPanel({ visible, onClose }: BackupPanelProps) {
  const { width: screenWidth } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.customerFormBox);
  const { busy, takeBackup, restoreBackup } = useBackupActions(onClose);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible && (
        <View className="flex-1 items-center justify-center bg-black/40">
          <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: boxWidth, maxHeight: '85%' }}>
            <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
              <AppText variant="title">Yedekleme</AppText>
              <Pressable
                onPress={onClose}
                accessibilityLabel="Kapat"
                className="items-center justify-center rounded-xl border border-line"
                style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
              >
                <MaterialIcons name="close" size={22} className="text-text-secondary" />
              </Pressable>
            </View>
            <BackupPanelContent busy={busy} onTakeBackup={takeBackup} onRestoreBackup={restoreBackup} />
          </View>
        </View>
      )}
    </Modal>
  );
}
