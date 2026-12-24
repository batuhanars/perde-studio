import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { readRejectionLookup } from '../../persistence/rejectionLookup';
import { getAppDb } from '../../persistence/startPersistence';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';
import { BackupPanelContent } from '../backup/components/BackupPanelContent';
import { useBackupActions } from '../backup/useBackupActions';
import { SYNC_BAR_TEXT, hasUnsentData, rejectionText } from './syncTexts';
import { useSyncActions } from './useSyncActions';
import { useRefreshPendingOnMount, useSyncPanelLine } from './useSyncStatus';

interface SyncPanelProps {
  visible: boolean;
  onClose: () => void;
}

/** Düğme yüksekliği (`BackupPanelContent` ile aynı: 52). */
const BUTTON_HEIGHT = 52;

/** Rail alt satırının rengiyle aynı üç ton, açık zeminde (§2: kırmızı = hata tonu, kehribar = `eksik-*`). */
const LINE_TEXT_CLASS = { error: 'text-danger-fg', warn: 'text-eksik-text', neutral: 'text-text' } as const;

/**
 * Senkron paneli (Senkron K4c, contract §4): `BackupPanel` iskeleti (uygulama içi kutu, köşe 18, başlık şeridi +
 * kapatma). Route değil. Yukarıdan aşağı: durum + "Şimdi Gönder" (ilk yükleme bekliyorsa "Buluta Gönder"),
 * gönderilemeyen değişiklikler, Yedek Al (DA2: yalnız buluta gitmemiş kayıt varken; Geri Yükle `canRestoreBackup`
 * ile zaten gizli). Bölüm bir kez göründüyse panel kapanana kadar kalır: eşitleme bitince parmağın altından kaybolmaz.
 */
export function SyncPanel({ visible, onClose }: SyncPanelProps) {
  const { width: screenWidth } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.customerFormBox);
  const line = useSyncPanelLine();
  const awaiting = useSyncStore((state) => state.awaitingInitialUpload);
  const rejections = useSyncStore((state) => state.rejections);
  const isOwner = useAuthStore((state) => state.status?.role === 'owner');
  const { syncing, disabled, syncNow, startInitialUpload } = useSyncActions();
  const { busy, takeBackup, restoreBackup } = useBackupActions(onClose);
  useRefreshPendingOnMount(visible);

  const unsent = useSyncStore((state) =>
    hasUnsentData({
      pendingOrderCount: state.pendingOrderCount,
      pendingCustomerCount: state.pendingCustomerCount,
      pendingSettings: state.pendingSettings,
      rejectionCount: state.rejections.length,
      awaitingInitialUpload: state.awaitingInitialUpload,
    }),
  );
  // Render sırasında state güncellemesi (React'in "önceki render'ı hatırla" deseni): effect gecikmesi olmadan.
  const [backupShown, setBackupShown] = useState(false);
  const keepBackup = visible && (backupShown || unsent);
  if (keepBackup !== backupShown) setBackupShown(keepBackup);
  const showBackup = keepBackup || busy !== null;

  // Satırın ne olduğu yerel veriden okunur; yalnız panel açıkken ve liste değişince.
  const views = useMemo(
    () => (visible ? rejections.map((item) => ({ item, view: rejectionText(item, readRejectionLookup(getAppDb(), item.table, item.id)) })) : []),
    [visible, rejections],
  );

  const staffWaiting = awaiting && !isOwner;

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

            <ScrollView>
              <View className="gap-4 p-6">
                {line.text !== null && (
                  <AppText variant="body" className={`font-sans-bold text-[17px] ${LINE_TEXT_CLASS[line.tone]}`}>
                    {line.text}
                  </AppText>
                )}

                {staffWaiting ? (
                  <AppText variant="body" className="font-sans-medium text-[15px] text-text-secondary">
                    {SYNC_BAR_TEXT.staffWait}
                  </AppText>
                ) : (
                  <Pressable
                    onPress={awaiting ? startInitialUpload : syncNow}
                    disabled={disabled}
                    accessibilityLabel={awaiting ? 'Buluta Gönder' : 'Şimdi Gönder'}
                    className={disabled ? 'items-center justify-center rounded-xl bg-primary/40' : 'items-center justify-center rounded-xl bg-primary'}
                    style={{
                      height: BUTTON_HEIGHT,
                      shadowColor: '#11243B',
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 1,
                      shadowRadius: 0,
                      elevation: 2,
                    }}
                  >
                    <AppText variant="body" className="font-sans-bold text-[17px] text-white">
                      {syncing ? 'Gönderiliyor…' : awaiting ? 'Buluta Gönder' : 'Şimdi Gönder'}
                    </AppText>
                  </Pressable>
                )}

                {views.length > 0 && (
                  <View className="gap-2">
                    <AppText variant="body" className="font-sans-bold text-[15px] text-text-secondary">
                      Gönderilemeyen değişiklikler
                    </AppText>
                    {views.map(({ item, view }) => (
                      <View
                        key={`${item.table}:${item.id}`}
                        className="flex-row items-center justify-between gap-3 rounded-xl border border-danger-border bg-danger-bg p-3"
                      >
                        <View className="flex-1 gap-1">
                          <AppText variant="body" className="font-sans-semibold text-[15px] text-danger-fg">
                            {view.text}
                          </AppText>
                          {view.detail !== null && (
                            <AppText variant="body" className="font-sans-medium text-[12.5px] text-text-muted">
                              {view.detail}
                            </AppText>
                          )}
                        </View>
                        <Pressable
                          onPress={() => useSyncStore.getState().acknowledgeRejection(item.id, item.table)}
                          accessibilityLabel="Tamam"
                          className="items-center justify-center rounded-[10px] border-[1.5px] border-line-strong bg-white px-[18px]"
                          style={{ height: 44 }}
                        >
                          <AppText variant="body" className="font-sans-bold text-[15.5px] text-text">
                            Tamam
                          </AppText>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              {showBackup && (
                <View className="border-t border-line">
                  <BackupPanelContent busy={busy} onTakeBackup={takeBackup} onRestoreBackup={restoreBackup} unsent />
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      )}
    </Modal>
  );
}
