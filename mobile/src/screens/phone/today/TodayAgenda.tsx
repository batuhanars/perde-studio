import { Linking, Pressable, View } from 'react-native';

import { CALENDAR_ENTRY_KIND_LABELS } from '@shared/domain/calendarEntry';
import { phoneCallUrl } from '@shared/domain/customer';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';
import { formatSyncTime } from '../../sync/syncTexts';
import { PhoneButton } from '../PhoneButton';
import { JobSection } from '../job/JobSection';
import type { AgendaRow } from './EntrySheet';

interface TodayAgendaProps {
  /** `null`: bugünün listesi bilinmiyor (hiç okunamadı ya da saklanan liste bu günü kapsamıyor). */
  rows: AgendaRow[] | null;
  error: 'network' | 'unknown' | null;
  fetchedAt: string | null;
  onOpen: (entryId: string) => void;
  onRetry: () => void;
}

function Row({ row, onOpen }: { row: AgendaRow; onOpen: (entryId: string) => void }) {
  const { entry, customer, subject } = row;
  const done = entry.doneAt !== null;
  const detail = done ? 'yapıldı' : (customer?.address ?? null);
  return (
    <View className="flex-row items-center gap-2 border-b border-line">
      <Pressable
        onPress={() => onOpen(entry.id)}
        accessibilityRole="button"
        className={`flex-1 flex-row items-center gap-3 py-2 ${done ? 'opacity-50' : ''}`}
        style={{ minHeight: TOUCH.fieldHeight }}
      >
        <AppText className="min-w-[52px] font-num-bold text-[20px]">{entry.time ?? '—'}</AppText>
        <View className="flex-1">
          <AppText className="font-sans-bold text-[15.5px]">{`${CALENDAR_ENTRY_KIND_LABELS[entry.kind]} · ${subject}`}</AppText>
          {detail !== null && (
            <AppText variant="subtitle" numberOfLines={1}>
              {detail}
            </AppText>
          )}
        </View>
      </Pressable>
      {customer !== null && customer.phone !== null && (
        <Pressable
          onPress={() =>
            Linking.openURL(phoneCallUrl(customer.phone!)).catch((error: unknown) => console.warn('Bağlantı açılamadı', error))
          }
          accessibilityRole="button"
          accessibilityLabel={`${customer.name}, ara`}
          className="items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white"
          style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
        >
          <MaterialIcons name="call" size={20} className="text-primary" />
        </Pressable>
      )}
    </View>
  );
}

/** Bugünün randevuları. Hata boş gün gibi gösterilmez; internet yokken saklanan liste okunma zamanıyla. */
export function TodayAgenda({ rows, error, fetchedAt, onOpen, onRetry }: TodayAgendaProps) {
  function content() {
    if (rows === null) {
      if (error === null) return <AppText variant="subtitle">Yükleniyor…</AppText>;
      return (
        <View className="gap-2">
          <AppText variant="subtitle">{error === 'network' ? 'Randevular için internet gerekir.' : 'Randevular alınamadı.'}</AppText>
          <PhoneButton label="Tekrar dene" tone="outline" onPress={onRetry} />
        </View>
      );
    }
    return (
      <View>
        {error !== null && fetchedAt !== null && (
          <AppText variant="subtitle">{`Son güncelleme: ${formatSyncTime(fetchedAt, new Date())}`}</AppText>
        )}
        {rows.length === 0 ? (
          <AppText variant="subtitle">Bugün randevu yok.</AppText>
        ) : (
          rows.map((row) => <Row key={row.entry.id} row={row} onOpen={onOpen} />)
        )}
      </View>
    );
  }

  return <JobSection title="Randevular">{content()}</JobSection>;
}
