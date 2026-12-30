import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import type { CalendarEntry } from '@shared/domain/calendarEntry';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { useCalendarStore } from '../../store/calendarStore';
import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';
import { CalendarNotice } from '../phone/calendar/CalendarNotice';
import { useAgendaRows } from '../phone/calendar/useAgendaRows';
import { useCalendarWritable } from '../phone/calendar/useCalendarWritable';
import { ScreenTopBar } from '../shell/ScreenTopBar';
import { CalendarEntryModal } from './CalendarEntryModal';
import { DayPanel } from './DayPanel';
import { EntryDetailModal } from './EntryDetailModal';
import { MonthGrid } from './MonthGrid';
import { monthTitle } from './monthItems';
import { useCalendarMonth } from './useCalendarMonth';

/** Açık pencere: kayıtlı girdi ya da yeni kayıt formu. */
type Modal = { entry: CalendarEntry | null; day: string } | null;

function ToolbarButton({ label, icon, onPress }: { label: string; icon?: 'chevron-left' | 'chevron-right'; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="items-center justify-center rounded-xl border border-line-strong bg-white px-3"
      style={{ minHeight: TOUCH.rowMin, minWidth: TOUCH.rowMin }}
    >
      {icon === undefined ? (
        <AppText className="font-sans-bold text-[15px]">{label}</AppText>
      ) : (
        <MaterialIcons name={icon} size={22} className="text-text-secondary" />
      )}
    </Pressable>
  );
}

/** Tabletin Takvim ekranı (`/calendar`): solda ay tablosu, sağda seçili gün. */
export function TabletCalendarScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ entry?: string; day?: string }>();
  const { width } = useWindowDimensions();
  const writable = useCalendarWritable();
  const error = useCalendarStore((state) => state.error);
  const view = useCalendarMonth();
  const rows = useAgendaRows(view.entries);
  const [modal, setModal] = useState<Modal>(null);
  const { select } = view;

  // Bildirimden gelen `?day=&entry=`: gün seçilir, kayıt listede görününce açılır ve parametre silinir.
  useEffect(() => {
    if (params.day === undefined) return;
    select(params.day);
    if (params.entry === undefined) router.setParams({ day: undefined });
    else void useCalendarStore.getState().refresh(params.day, params.day); // yeni girilmiş kayıt listede olmayabilir
  }, [params.day, params.entry, select, router]);
  useEffect(() => {
    const found = rows?.find((row) => row.entry.id === params.entry);
    if (found === undefined) return;
    setModal({ entry: found.entry, day: found.entry.day });
    router.setParams({ entry: undefined, day: undefined });
  }, [rows, params.entry, router]);

  const opened = modal?.entry ?? null;
  const openedRow = rows?.find((row) => row.entry.id === opened?.id);

  return (
    <View className="flex-1 bg-page">
      <ScreenTopBar title="Takvim" subtitle={`${monthTitle(view.month)} · ${view.deliveryCount} teslim, ${view.installationCount} montaj, ${view.entryCount} kayıt`} />
      <CalendarNotice />
      <View className="min-h-0 flex-1 flex-row gap-4 p-4">
        <View className="min-w-0 flex-1 gap-3">
          <View className="flex-row items-center gap-2">
            <ToolbarButton label="Önceki ay" icon="chevron-left" onPress={() => view.shift(-1)} />
            <ToolbarButton label="Sonraki ay" icon="chevron-right" onPress={() => view.shift(1)} />
            <AppText className="font-sans-bold text-[19px]">{monthTitle(view.month)}</AppText>
            {view.selected !== view.today && <ToolbarButton label="Bugün" onPress={() => select(view.today)} />}
          </View>
          <MonthGrid month={view.month} today={view.today} selected={view.selected} days={view.days} itemsByDay={view.itemsByDay} onSelect={select} />
        </View>
        <View style={{ width: clampWidth(width, LAYOUT.calendarDayPanel) }}>
          <DayPanel
            day={view.selected}
            today={view.today}
            jobs={view.jobs}
            installations={view.installations}
            rows={rows}
            error={error}
            fetchedAt={view.fetchedAt}
            writable={writable}
            onOpenOrder={(orderId) => router.push(`/orders/${orderId}/summary`)}
            onOpenEntry={(id) => {
              const row = rows?.find((candidate) => candidate.entry.id === id);
              if (row !== undefined) setModal({ entry: row.entry, day: row.entry.day });
            }}
            onAdd={() => setModal({ entry: null, day: view.selected })}
            onRetry={() => void view.refreshMonth()}
          />
        </View>
      </View>
      {modal !== null &&
        (writable ? (
          <CalendarEntryModal
            entry={modal.entry}
            day={modal.day}
            onClose={() => setModal(null)}
            onSaved={(day) => {
              setModal(null);
              select(day);
            }}
          />
        ) : (
          openedRow !== undefined && <EntryDetailModal row={openedRow} onClose={() => setModal(null)} />
        ))}
    </View>
  );
}
