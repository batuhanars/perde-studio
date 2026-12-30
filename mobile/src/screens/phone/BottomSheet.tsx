import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardReveal } from '../../components/shared/useKeyboardReveal';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { TOUCH, withBottomInset } from '../../theme/layout';
import { MessageHost } from '../../components/shared/MessageHost';

interface BottomSheetProps {
  title: string;
  /** Kapatma düğmesi, boşluğa dokunma ve Android geri tuşu. */
  onClose: () => void;
  children: ReactNode;
  /** İmza gibi: boşluğa dokunma kapatmaz (yalnız kapat düğmesi ve geri tuşu). */
  fixed?: boolean;
}

/** Alttan açılan pencere; klavye açılınca onun üstünde kalır (`FormModal`ın telefon karşılığı). */
export function BottomSheet({ title, onClose, children, fixed = false }: BottomSheetProps) {
  const { bottom } = useSafeAreaInsets();
  const { keyboardHeight, scrollProps } = useKeyboardReveal();
  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={{ paddingBottom: keyboardHeight }}>
        <Pressable
          onPress={fixed ? undefined : onClose}
          accessible={!fixed}
          accessibilityLabel={fixed ? undefined : 'Kapat'}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(14, 32, 31, 0.4)' }}
        />
        <View className="overflow-hidden rounded-t-[18px] bg-surface-raised" style={{ maxHeight: '85%', flexShrink: 1 }}>
          <View className="flex-row items-center gap-3 border-b border-line bg-white px-4 py-2">
            <AppText variant="title" className="flex-1 text-[18px]">
              {title}
            </AppText>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Kapat"
              className="items-center justify-center rounded-xl border border-line"
              style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
            >
              <MaterialIcons name="close" size={22} className="text-text-secondary" />
            </Pressable>
          </View>
          <ScrollView
            {...scrollProps}
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ gap: 14, padding: 16, paddingBottom: withBottomInset(16, bottom) }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </View>
        <MessageHost inModal />
      </View>
    </Modal>
  );
}
