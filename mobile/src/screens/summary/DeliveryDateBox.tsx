import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { deliveryDateFromPicker, deliveryDateToPickerValue, formatDeliveryDate } from '@shared/domain/orderSummary';
import { SHOWS_PHONE_LAYOUT } from '../../lib/deviceLayout';
import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';

/** Telefonda oranla gelen genişlik "30.12.2026" ve temizle düğmesine yetmiyor (dp). */
const PHONE_MIN_WIDTH = 176;

interface DeliveryDateBoxProps {
  /** Kutunun üstündeki etiket ("Teslim Tarihi", "Sipariş Tarihi"). */
  label: string;
  /** `true` ise etiket yazılmaz (başlığı zaten yazan bölüm). */
  hideLabel?: boolean;
  /** Saklanan `YYYY-MM-DD`; `null` = girilmedi. */
  value: string | null;
  onChange: (stored: string | null) => void;
  /** `false` ise × yok, tarih temizlenemez (sipariş tarihi). Varsayılan `true`. */
  clearable?: boolean;
  /** `true` ise salt okunur kutu (kilitli sipariş): dokunma yok, soluk zemin. */
  disabled?: boolean;
  /** Erişilebilirlik etiketleri; verilmezse `label` ve `label` + " temizle". */
  accessibilityLabel?: string;
  clearAccessibilityLabel?: string;
}

/**
 * Tarih kutusu (Sipariş Özeti Ö3; Teslim J4'te Sipariş Tarihi için genelleştirildi). Dokununca seçici açılır: Android'de
 * sistemin tarih penceresi (`DateTimePickerAndroid`), iOS'ta `inline` takvimi
 * taşıyan uygulama içi kutu (Tamam / Vazgeç). Tarih `YYYY-MM-DD` olarak saklanır
 * (`deliveryDateFromPicker`, yerel gün, saat dilimi kayması yok), gösterim
 * `GG.AA.YYYY`. Seçili tarihin yanındaki × temizler (`null`). Sipariş tarihinden
 * önce olması engellenmez (kural uydurulmaz).
 */
export function DeliveryDateBox({
  label,
  hideLabel = false,
  value,
  onChange,
  clearable = true,
  disabled = false,
  accessibilityLabel = label,
  clearAccessibilityLabel = `${label} temizle`,
}: DeliveryDateBoxProps) {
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
    <View style={{ width: boxWidth, flexShrink: 1, minWidth: SHOWS_PHONE_LAYOUT ? PHONE_MIN_WIDTH : 0 }}>
      {!hideLabel && (
        <AppText variant="label" className="font-sans-bold text-[11px] tracking-[0.08em]">
          {label}
        </AppText>
      )}
      <View
        className={
          disabled
            ? 'flex-row items-center rounded-[10px] border border-line-soft bg-surface-alt'
            : 'flex-row items-center rounded-[10px] border border-line-strong bg-surface'
        }
        style={{ minHeight: TOUCH.rowMin }}
      >
        <Pressable
          onPress={open}
          disabled={disabled}
          accessibilityLabel={accessibilityLabel}
          className="flex-1 justify-center self-stretch px-3"
        >
          <AppText
            variant="measurement"
            className={disabled ? 'font-num-bold text-[18px] text-text-secondary' : 'font-num-bold text-[18px]'}
            numberOfLines={1}
          >
            {formatDeliveryDate(value)}
          </AppText>
        </Pressable>
        {clearable && !disabled && value !== null && (
          <Pressable
            onPress={() => onChange(null)}
            accessibilityLabel={clearAccessibilityLabel}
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
