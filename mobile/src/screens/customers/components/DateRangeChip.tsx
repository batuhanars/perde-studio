import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import type { DateRange } from '@shared/domain/archiveSearch';
import { formatDateRangeLabel, normalizeDateRange } from '@shared/domain/archiveSearch';
import { deliveryDateFromPicker, deliveryDateToPickerValue } from '@shared/domain/orderSummary';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';

interface DateRangeChipProps {
  range: DateRange | null;
  onChange: (range: DateRange | null) => void;
  /** Yanındaki öğelerle aynı boy (dp); verilmezse arama kutusu boyu. */
  height?: number;
}

/**
 * "Tarih" çipi (Arşiv Arama A-d). Dokununca önce başlangıç, sonra bitiş günü
 * seçilir; bitiş başlangıçtan önceyse `normalizeDateRange` ikisini yer
 * değiştirir. Başlangıç seçilip bitişte vazgeçilirse aralık kurulmaz. Seçici
 * kullanımı `DeliveryDateBox`la aynı: Android'de sistemin tarih penceresi,
 * iOS'ta `inline` takvimli uygulama içi kutu; gün yerel `YYYY-MM-DD`
 * (`deliveryDateFromPicker`). Seçiliyken çip "GG.AA – GG.AA" yazar, "×" temizler.
 */
export function DateRangeChip({ range, onChange, height = TOUCH.fieldHeight }: DateRangeChipProps) {
  const { width: screenWidth } = useWindowDimensions();
  const [iosStep, setIosStep] = useState<'from' | 'to' | null>(null);
  const [iosFrom, setIosFrom] = useState<string | null>(null);
  const [draft, setDraft] = useState<Date>(() => new Date());

  function open() {
    const start = deliveryDateToPickerValue(range?.from ?? null) ?? new Date();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: start,
        mode: 'date',
        title: 'Başlangıç günü',
        onChange: (event: DateTimePickerEvent, fromDate?: Date) => {
          if (event.type !== 'set' || fromDate === undefined) return;
          const from = deliveryDateFromPicker(fromDate);
          // İlk pencere kapanırken hemen açılan ikinci pencere düşüyordu: bir kare bekle.
          setTimeout(() => {
            DateTimePickerAndroid.open({
              value: fromDate,
              mode: 'date',
              title: 'Bitiş günü',
              onChange: (toEvent: DateTimePickerEvent, toDate?: Date) => {
                if (toEvent.type !== 'set' || toDate === undefined) return;
                onChange(normalizeDateRange(from, deliveryDateFromPicker(toDate)));
              },
            });
          }, 0);
        },
      });
      return;
    }
    setDraft(start);
    setIosFrom(null);
    setIosStep('from');
  }

  function confirmIos() {
    const day = deliveryDateFromPicker(draft);
    if (iosStep === 'from') {
      setIosFrom(day);
      setIosStep('to');
      return;
    }
    if (iosFrom !== null) onChange(normalizeDateRange(iosFrom, day));
    setIosStep(null);
  }

  const selected = range !== null;

  return (
    <View
      className={
        selected
          ? 'flex-row items-center rounded-xl bg-primary'
          : 'flex-row items-center rounded-xl border-[1.5px] border-line-strong bg-white'
      }
      style={{ height }}
    >
      <Pressable
        onPress={open}
        accessibilityLabel="Tarih"
        className="flex-row items-center gap-2 self-stretch px-5"
      >
        {!selected && <MaterialIcons name="event" size={20} className="text-text-secondary" />}
        <AppText variant="body" className={selected ? 'font-sans-bold text-base text-white' : 'font-sans-bold text-base text-text'}>
          {selected ? formatDateRangeLabel(range) : 'Tarih'}
        </AppText>
      </Pressable>
      {selected && (
        <Pressable
          onPress={() => onChange(null)}
          accessibilityLabel="Tarih aralığını temizle"
          className="items-center justify-center self-stretch pr-3"
          style={{ width: TOUCH.rowMin }}
        >
          <MaterialIcons name="close" size={20} className="text-white" />
        </Pressable>
      )}

      {Platform.OS === 'ios' && (
        <Modal visible={iosStep !== null} transparent animationType="fade" onRequestClose={() => setIosStep(null)}>
          <View className="flex-1 items-center justify-center bg-black/40">
            <View className="gap-3 rounded-[18px] bg-surface-raised p-5" style={{ width: clampWidth(screenWidth, LAYOUT.customerFormBox) }}>
              <AppText variant="label" className="font-sans-bold">
                {iosStep === 'to' ? 'Bitiş günü' : 'Başlangıç günü'}
              </AppText>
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
                  onPress={() => setIosStep(null)}
                  accessibilityLabel="Vazgeç"
                  className="flex-1 items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white"
                  style={{ height: TOUCH.buttonMin }}
                >
                  <AppText variant="body" className="font-sans-bold text-base text-text">
                    Vazgeç
                  </AppText>
                </Pressable>
                <Pressable
                  onPress={confirmIos}
                  accessibilityLabel={iosStep === 'from' ? 'İleri' : 'Tamam'}
                  className="flex-1 items-center justify-center rounded-xl bg-primary"
                  style={{ height: TOUCH.buttonMin }}
                >
                  <AppText variant="body" className="font-sans-bold text-base text-white">
                    {iosStep === 'from' ? 'İleri' : 'Tamam'}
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
