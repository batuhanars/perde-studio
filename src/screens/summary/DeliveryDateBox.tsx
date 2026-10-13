import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { deliveryDateFromPicker, deliveryDateToPickerValue, formatDeliveryDate } from '../../domain/orderSummary';
import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';

interface DeliveryDateBoxProps {
  /** Saklanan `YYYY-MM-DD`; `null` = girilmedi. */
  value: string | null;
  onChange: (stored: string | null) => void;
}

/**
 * Teslim Tarihi kutusu (Sipariş Özeti Ö3). Dokununca seçici açılır: Android'de
 * sistemin tarih penceresi (`DateTimePickerAndroid`), iOS'ta `inline` takvimi
 * taşıyan uygulama içi kutu (Tamam / Vazgeç). Tarih `YYYY-MM-DD` olarak saklanır
 * (`deliveryDateFromPicker`, yerel gün, saat dilimi kayması yok), gösterim
 * `GG.AA.YYYY`. Seçili tarihin yanındaki × temizler (`null`). Sipariş tarihinden
 * önce olması engellenmez (kural uydurulmaz).
 */
export function DeliveryDateBox({ value, onChange }: DeliveryDateBoxProps) {
  const { width: screenWidth } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.summaryDateBox);
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(() => new Date());

  function open() {
    const start = deliveryDateToPickerValue(value) ?? new Date();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: start,
        mode: 'date',
        onChange: (event: DateTimePickerEvent, date?: Date) => {
          if (event.type === 'set' && date !== undefined) onChange(deliveryDateFromPicker(date));
        },
      });
      return;
    }
    setDraft(start);
    setIosOpen(true);
  }

  return (
    <View style={{ width: boxWidth, flexShrink: 1, minWidth: 0 }}>
      <AppText variant="label" className="font-sans-bold text-[11px] tracking-[0.08em]">
        Teslim Tarihi
      </AppText>
      <View className="flex-row items-center rounded-[10px] border border-line-strong bg-surface" style={{ minHeight: TOUCH.rowMin }}>
        <Pressable
          onPress={open}
          accessibilityLabel="Teslim tarihi"
          className="flex-1 justify-center self-stretch px-3"
        >
          <AppText variant="measurement" className="font-num-bold text-[18px]" numberOfLines={1}>
            {formatDeliveryDate(value)}
          </AppText>
        </Pressable>
        {value !== null && (
          <Pressable
            onPress={() => onChange(null)}
            accessibilityLabel="Teslim tarihini temizle"
            className="items-center justify-center"
            style={{ width: TOUCH.rowMin - 2, height: TOUCH.rowMin - 2 }}
          >
            <MaterialIcons name="close" size={18} className="text-text-muted" />
          </Pressable>
        )}
      </View>

      {Platform.OS === 'ios' && (
        <Modal visible={iosOpen} transparent animationType="fade" onRequestClose={() => setIosOpen(false)}>
          <View className="flex-1 items-center justify-center bg-black/40">
            <View className="gap-3 rounded-[18px] bg-surface-raised p-5" style={{ width: clampWidth(screenWidth, LAYOUT.customerFormBox) }}>
              <DateTimePicker
                value={draft}
                mode="date"
                display="inline"
                locale="tr-TR"
                onChange={(_event: DateTimePickerEvent, date?: Date) => {
                  if (date !== undefined) setDraft(date);
                }}
              />
              <View className="flex-row gap-3">
                <Pressable
                  onPress={() => setIosOpen(false)}
                  accessibilityLabel="Vazgeç"
                  className="flex-1 items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white"
                  style={{ height: TOUCH.buttonMin }}
                >
                  <AppText variant="body" className="font-sans-bold text-base text-text">
                    Vazgeç
                  </AppText>
                </Pressable>
                <Pressable
                  onPress={() => {
                    onChange(deliveryDateFromPicker(draft));
                    setIosOpen(false);
                  }}
                  accessibilityLabel="Tamam"
                  className="flex-1 items-center justify-center rounded-xl bg-primary"
                  style={{ height: TOUCH.buttonMin }}
                >
                  <AppText variant="body" className="font-sans-bold text-base text-white">
                    Tamam
                  </AppText>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}
