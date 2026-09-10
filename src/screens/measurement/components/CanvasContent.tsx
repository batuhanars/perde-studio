import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TEMPLATES } from '../../../domain/template';
import type { TemplateType } from '../../../domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { TemplatePicker } from './TemplatePicker';

/**
 * Orta tuval alanının G2 içeriği: "Pencere Ekle" tetikleyicisi, şablon
 * seçici ve seçili odanın pencerelerinin **basit** bir listesi.
 *
 * Ölçekli render, gerçek geometri G3'ün işi (contract §7d "YAPMAYACAKLARIN")
 * — burada yalnız pencerenin var olduğu görünsün diye düz bir liste var.
 *
 * Şablon seçicinin açık/kapalı durumu yalnız bu component'e ait geçici UI
 * durumu; başka hiçbir component bunu bilmesi gerekmediği için
 * `MeasurementScreen`'e taşınmıyor (contract §1: domain dışı state ekranın
 * üstüne taşınmaz, yalnız gerektiği yerde tutulur).
 */
export function CanvasContent() {
  const selectedRoom = useMeasurementStore((state) => state.rooms.find((room) => room.id === state.selectedRoomId) ?? null);
  const addWindow = useMeasurementStore((state) => state.addWindow);

  const [pickerOpen, setPickerOpen] = useState(false);

  if (!selectedRoom) return null;

  function handleTemplateSelect(type: TemplateType) {
    addWindow(type);
  }

  return (
    <View className="gap-3 p-4">
      <Pressable
        onPress={() => setPickerOpen(true)}
        className="flex-row items-center justify-center gap-2 self-start rounded-md bg-primary px-4"
        style={{ minHeight: TOUCH.buttonMin, maxHeight: TOUCH.buttonMax }}
      >
        <MaterialIcons name="add" size={20} className="text-white" />
        <AppText variant="body" className="font-sans-semibold text-white">
          Pencere Ekle
        </AppText>
      </Pressable>

      {selectedRoom.windows.map((window, index) => {
        const definition = TEMPLATES.find((t) => t.type === window.templateType);
        return (
          <View key={window.id} className="rounded-md border border-line bg-surface p-3">
            <AppText variant="body">
              Pencere {index + 1} · {definition?.name ?? window.templateType}
            </AppText>
            <AppText variant="subtitle">{window.widthSegments.length} parça</AppText>
          </View>
        );
      })}

      <TemplatePicker
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={handleTemplateSelect}
      />
    </View>
  );
}
