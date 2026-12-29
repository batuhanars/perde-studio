import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { interpolate, type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useMeasurementStore } from '../../../store/measurementStore';
import { CANVAS_HEADER_COMPACT_BELOW, CANVAS_HEADER_HANDLE_CLEARANCE } from '../../../theme/layout';
import { CatalogModal } from '../../catalog/CatalogModal';
import { useReadOnly } from '../readOnlyContext';

/** Şerit yüksekliği (tasarım satır 81: `height:64px`). */
const HEADER_HEIGHT = 64;
/** Şeritteki düğmelerin ölçüsü (tasarım satır 82, 85: `height:48px`). */
const BUTTON_SIZE = 48;
/** Geri/ileri arasındaki dikey ayraç (tasarım satır 92: `1px x 32px`). */
const DIVIDER_HEIGHT = 32;

interface CanvasHeaderProps {
  onAddWindow: () => void;
  /** Yan panellerin açıklığı (`usePanelSlide`): o taraftaki tutamağın payı buna göre değişir (G10g-2). */
  roomListSlide: SharedValue<number>;
  propertiesPanelSlide: SharedValue<number>;
}

/**
 * Tuvalin başlık şeridi (contract §7k).
 *
 * Tasarımdan birebir (`Perde Olcu Ekrani.dc.html` satır 81-95): 64 yüksek,
 * `surface-raised` zemin, altında `1px line-soft`, iç boşluk 20. Solda
 * "Pencere Ekle", sağda geri al · ileri al · ayraç · "Ölçüler cm".
 *
 * **Neden ayrı şerit:** G3'ten beri "Pencere Ekle" doğrudan tuvalin üstünde
 * duruyordu ve tuvale ait bir öğe gibi görünüyordu (sahibi 2026-09-11'de
 * işaret etti). Tasarımda tuval alanı ile eylem şeridi ayrı katmanlar; şerit
 * kendi zemini ve alt kenarıyla tuvalden ayrılıyor.
 *
 * Sağ grupta "Katalog" düğmesi (Teslim K4): kilitli siparişte de görünür, katalog
 * siparişe ait değil. Şerit dar kalırsa (iki panel açık) yazı kalkar, ikon kalır.
 *
 * "Ölçüler cm" salt bilgi — tuş takımındaki cm/mt geçişi yalnız GİRİŞ
 * kolaylığı, saklama her zaman santim (`types.ts`, `Measurement`). Şerit bunu
 * kullanıcıya söylüyor.
 */
export function CanvasHeader({ onAddWindow, roomListSlide, propertiesPanelSlide }: CanvasHeaderProps) {
  const readOnly = useReadOnly();
  const [catalogOpen, setCatalogOpen] = useState(false);
  // Genişliğin kendisi değil sonucu tutulur: panel kayarken her karede yeniden çizim olmaz.
  const [compact, setCompact] = useState(false);
  const undo = useMeasurementStore((state) => state.undo);
  const redo = useMeasurementStore((state) => state.redo);
  // Düğmelerin etkinliği SEÇİLİ ODANIN yığınından okunur (G10b, contract
  // §7m) — oda seçili değilse ikisi de pasif.
  const canUndo = useMeasurementStore((state) => {
    const roomId = state.selectedRoomId;
    return roomId !== null && (state.historyByRoom[roomId]?.past.length ?? 0) > 0;
  });
  const canRedo = useMeasurementStore((state) => {
    const roomId = state.selectedRoomId;
    return roomId !== null && (state.historyByRoom[roomId]?.future.length ?? 0) > 0;
  });

  // Şeridin sol ucu oda listesi tutamağına, sağ ucu özellik paneli
  // tutamağına bakıyor — her iki tarafın iç boşluğu O TARAFIN tutamağının
  // AÇIK/KAPALI durumuna göre ayrı hesaplanır (G10g-2, contract §7m):
  // kapalıyken tutamak tümüyle şeride taştığı için pay artıyor.
  const paddingStyle = useAnimatedStyle(() => ({
    paddingLeft: interpolate(roomListSlide.value, [0, 1], [CANVAS_HEADER_HANDLE_CLEARANCE.closed, CANVAS_HEADER_HANDLE_CLEARANCE.open]),
    paddingRight: interpolate(propertiesPanelSlide.value, [0, 1], [CANVAS_HEADER_HANDLE_CLEARANCE.closed, CANVAS_HEADER_HANDLE_CLEARANCE.open]),
  }));

  return (
    <View className="border-b border-line-soft bg-surface-raised" onLayout={(event) => setCompact(event.nativeEvent.layout.width < CANVAS_HEADER_COMPACT_BELOW)}>
      <Animated.View
        style={[{ height: HEADER_HEIGHT - 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, paddingStyle]}
      >
        {/* Salt okunur (kilitli sipariş): ekleme ve geri/ileri al yok, yalnız "Ölçüler cm" kalır (L2). */}
        {readOnly ? (
          <View />
        ) : (
          <Pressable
            onPress={onAddWindow}
            className="flex-row items-center gap-2 rounded-xl bg-primary px-[22px]"
            style={{ height: BUTTON_SIZE }}
          >
            <MaterialIcons name="add" size={23} className="text-white" />
            <AppText variant="body" className="font-sans-bold text-[17px] text-white">
              Pencere Ekle
            </AppText>
          </Pressable>
        )}

        <View className="flex-row items-center gap-2.5">
          {!readOnly && (
            <>
              <HistoryButton icon="undo" label="Geri Al" enabled={canUndo} onPress={undo} />
              <HistoryButton icon="redo" label="İleri Al" enabled={canRedo} onPress={redo} />

              <View className="mx-1 bg-line" style={{ width: 1, height: DIVIDER_HEIGHT }} />
            </>
          )}

          <Pressable
            onPress={() => setCatalogOpen(true)}
            accessibilityLabel="Katalog"
            className="flex-row items-center justify-center gap-2 rounded-xl border border-line-strong bg-white px-3.5"
            style={{ height: BUTTON_SIZE, minWidth: BUTTON_SIZE }}
          >
            <MaterialIcons name="menu-book" size={22} className="text-text-secondary" />
            {!compact && (
              <AppText variant="body" className="font-sans-bold text-[16px] text-text-secondary">
                Katalog
              </AppText>
            )}
          </Pressable>

          <AppText variant="body" className="font-sans-semibold text-sm text-text-muted">
            Ölçüler cm
          </AppText>
        </View>
      </Animated.View>

      <CatalogModal visible={catalogOpen} onClose={() => setCatalogOpen(false)} />
    </View>
  );
}

/**
 * Geri/ileri düğmesi. Etkin değilken tasarımın kendi ölçüsüyle soluklaşıyor
 * (satır 90: `opacity:.42`) **ve dokunmayı kabul etmiyor** — tasarımda ileri
 * düğmesi bu halde çizilmişti.
 *
 * Görsel ölçü 48x48; `hitSlop` yok çünkü 48 zaten F0-10'un 44dp alt sınırının
 * üstünde.
 */
function HistoryButton({
  icon,
  label,
  enabled,
  onPress,
}: {
  icon: 'undo' | 'redo';
  label: string;
  enabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!enabled}
      accessibilityLabel={label}
      className="items-center justify-center rounded-xl border border-line-strong bg-white"
      style={{ width: BUTTON_SIZE, height: BUTTON_SIZE, opacity: enabled ? 1 : 0.42 }}
    >
      <MaterialIcons name={icon} size={22} className="text-text-secondary" />
    </Pressable>
  );
}
