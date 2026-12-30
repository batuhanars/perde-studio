import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, View } from 'react-native';
import Pdf from 'react-native-pdf';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MessageHost } from './MessageHost';
import { SHOWS_PHONE_LAYOUT } from '../../lib/deviceLayout';
import { TOUCH } from '../../theme/layout';
import { AppText } from '../ui/AppText';

interface DocumentPreviewModalProps {
  /** Önizlenecek PDF dosyasının `uri`'si (Paylaş/Yazdır'ın kullandığı dosya). */
  uri: string | null;
  title: string;
  onShare: () => void;
  onPrint: () => void;
  onClose: () => void;
  /** Paylaş/Yazdır pasif (Sipariş Föyü, Teslim Revize BH: gönderilecek ürün yoksa). */
  actionsDisabled?: boolean;
  /** Üst şeridin altında ek satır (Sipariş Föyü'nde "Daha önce gönderilenler de olsun" anahtarı). */
  toolbar?: ReactNode;
  /** Doluysa PDF yerine bu metin gösterilir ("Gönderilecek ürün yok"). */
  emptyText?: string | null;
}

function BarButton({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className="items-center justify-center rounded-xl border border-primary-border bg-white px-4"
      style={{ minHeight: TOUCH.buttonMin, opacity: disabled ? 0.4 : 1 }}
    >
      <AppText variant="body" className="font-sans-bold text-base text-primary-dark" numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

/**
 * Belge önizlemesi (Teslim Revize W2): tam ekran, üretilen PDF'in kendisi
 * (`react-native-pdf`; ayrı HTML görünümü yok). Dikey kaydırma, iki parmakla
 * yakınlaştırma, çift dokunuş. `cache: false`: yan yana açılan iki belge
 * birbirinin görüntüsünü göstermesin. Paylaş/Yazdır çağıranın işi; önizleme açık kalır.
 * `react-native-pdf`'i yalnız bu dosya import eder.
 */
export function DocumentPreviewModal({ uri, title, onShare, onPrint, onClose, actionsDisabled = false, toolbar, emptyText = null }: DocumentPreviewModalProps) {
  const insets = useSafeAreaInsets();
  const [failed, setFailed] = useState(false);
  const heading = (
    <AppText variant="body" className="flex-1 text-center font-sans-bold text-base text-text" numberOfLines={1}>
      {title}
    </AppText>
  );

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 bg-page" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <View className="flex-row items-center gap-2.5 border-b border-line-softer bg-white px-4 py-2.5">
          <BarButton label="Kapat" onPress={onClose} />
          {SHOWS_PHONE_LAYOUT ? <View className="flex-1" /> : heading}
          <BarButton label="Paylaş" onPress={onShare} disabled={actionsDisabled} />
          <BarButton label="Yazdır" onPress={onPrint} disabled={actionsDisabled} />
        </View>
        {/* Telefonda başlık düğmelerin arasına sığmaz, kendi satırında durur. */}
        {SHOWS_PHONE_LAYOUT && <View className="flex-row bg-white px-4 py-2">{heading}</View>}
        {toolbar}

        {emptyText !== null ? (
          <View className="flex-1 items-center justify-center">
            <AppText variant="body" className="text-base text-text-secondary">
              {emptyText}
            </AppText>
          </View>
        ) : uri === null ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" />
          </View>
        ) : failed ? (
          <View className="flex-1 items-center justify-center">
            <AppText variant="body" className="text-base text-text-secondary">
              Belge açılamadı
            </AppText>
          </View>
        ) : (
          <Pdf
            source={{ uri, cache: false }}
            style={{ flex: 1 }}
            minScale={0.5} // iki parmakla küçültme: açılış ölçeğinin altına inilebilir
            maxScale={4}
            fitPolicy={0}
            enablePaging={false}
            renderActivityIndicator={() => <ActivityIndicator size="large" />}
            onError={() => setFailed(true)}
          />
        )}
      </View>
      <MessageHost inModal />
    </Modal>
  );
}
