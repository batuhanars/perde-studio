import { useFocusEffect, useLocalSearchParams, usePathname, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { istanbulDayKey } from '@shared/domain/accountAccess';
import { enteredFromNotification } from '../../../notifications/notificationEntry';
import { AUTH_ENABLED } from '../../../remote/config';
import { useAccountReadOnly } from '../../../store/authStore';
import { dayAgenda, useCalendarStore } from '../../../store/calendarStore';
import { useReportPinStore } from '../../../store/reportPinStore';
import { useSetup } from '../../setup/useSetup';
import { AgendaSections } from '../calendar/AgendaSections';
import { PendingInstallations, usePendingInstallations } from '../calendar/PendingInstallations';
import { CALENDAR_TEXT } from '../calendar/calendarTexts';
import { EntryModals, type EntryModal } from '../calendar/EntryModals';
import { useAgendaRows } from '../calendar/useAgendaRows';
import { useCalendarWritable } from '../calendar/useCalendarWritable';
import { useOnFocusAndResume } from '../calendar/useOnFocusAndResume';
import { FAB_CLEARANCE, PhoneFab, type FabAction } from '../PhoneFab';
import { PhoneHeader } from '../PhoneHeader';
import { SETTINGS_HREF } from '../phoneTabs';
import { PhoneSyncBar } from './PhoneSyncBar';
import { PushCard } from './PushCard';
import { StartCard } from './StartCard';
import { TodayJobs } from './TodayJobs';
import { dayTitle } from './todayText';

/** Kurulum açılmadıysa yeniden deneme aralığı (ms). */
const SETUP_RETRY_MS = 500;

/** Telefonun açılış ekranı: cevap bekleyen montajlar, bugünün randevuları, yaklaşan teslimler, alacaklar. */
export function TodayScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const { entry: wanted } = useLocalSearchParams<{ entry?: string }>();
  const readOnly = useAccountReadOnly();
  const calendarWritable = useCalendarWritable();
  const pinStatus = useReportPinStore((state) => state.status);
  const loadPin = useReportPinStore((state) => state.load);
  const days = useCalendarStore((state) => state.days);
  const error = useCalendarStore((state) => state.error);
  const refresh = useCalendarStore((state) => state.refresh);
  const [today, setToday] = useState(() => istanbulDayKey(Date.now()));
  const [modal, setModal] = useState<EntryModal>(null);
  const [pulled, setPulled] = useState(false);
  const setup = useSetup();

  // Açılışta ve öne gelince: gün yeniden okunur, liste yenilenir.
  useOnFocusAndResume(
    useCallback(() => {
      setToday(istanbulDayKey(Date.now()));
      void refresh();
    }, [refresh])
  );

  useEffect(() => {
    void loadPin();
  }, [loadPin]);

  async function pull() {
    setPulled(true);
    await refresh();
    setPulled(false);
  }

  const entries = useMemo(() => dayAgenda(days, today), [days, today]);
  const rows = useAgendaRows(entries);
  const waiting = usePendingInstallations(today);

  // Randevu bildiriminden gelindiyse (`?entry=`) o kaydın penceresi açılır.
  useEffect(() => {
    if (wanted === undefined || !rows?.some((row) => row.entry.id === wanted)) return;
    setModal({ view: 'detail', id: wanted });
    router.setParams({ entry: undefined });
  }, [wanted, rows, router]);

  // İlk kurulum yalnız Bugün öne geldiğinde açılır; bildirimle gelinen sayfa kesilmez.
  // Kökteki yönlendirme bitmeden açılan sayfa onun `replace`ine ezilir (bkz. `canOpenReminderRoute`): yol beklenir.
  const openSetup = setup.shouldOpen && wanted === undefined && !enteredFromNotification() && pathname === '/today';
  useFocusEffect(
    useCallback(() => {
      if (!openSetup) return;
      // Bildirime dokunuş açılışta bir tur sonra işlenir.
      const open = () => {
        if (!enteredFromNotification()) router.navigate('/setup' as never);
      };
      const timer = setTimeout(open, 0);
      // Açılınca Bugün odağı bırakır ve deneme durur; `navigate` aynı sayfayı ikinci kez açmaz.
      const retry = setInterval(open, SETUP_RETRY_MS);
      return () => {
        clearTimeout(timer);
        clearInterval(retry);
      };
    }, [openSetup, router])
  );

  const newJob: FabAction = { icon: 'newJob', label: 'Yeni İş', onPress: () => router.push('/jobs/new') };
  const newEntry: FabAction = {
    icon: 'addAppointment',
    label: CALENDAR_TEXT.add,
    onPress: () => setModal({ view: 'form', entry: null, day: today }),
  };

  return (
    <View className="flex-1 bg-surface">
      <PhoneHeader title="Bugün" subtitle={dayTitle(today)} />

      <ScrollView
        contentContainerStyle={{ gap: 8, padding: 16, paddingBottom: FAB_CLEARANCE }}
        refreshControl={<RefreshControl refreshing={pulled} onRefresh={() => void pull()} />}
      >
        <PhoneSyncBar onDetails={() => router.push(SETTINGS_HREF)} />
        {/* Başlangıç kartı dururken bildirim daveti bekler (seçim kaybolmaz). */}
        {setup.cardVisible ? <StartCard card={setup.card} onClose={setup.closeCard} /> : <PushCard />}
        <PendingInstallations scope="today" rows={waiting} onOpen={(orderId) => router.push(`/orders/${orderId}/summary`)} />
        {/* Girişsiz derlemede takvim yok (veri sunucuda). */}
        {AUTH_ENABLED && (
          <AgendaSections
            scope="today"
            rows={rows}
            error={error}
            fetchedAt={days[today]?.fetchedAt}
            emptyText="Bugün randevu yok."
            onOpen={(id) => setModal({ view: 'detail', id })}
            onRetry={() => void refresh()}
          />
        )}
        <TodayJobs today={today} showMoney={pinStatus === 'off'} />
      </ScrollView>
      {!readOnly && <PhoneFab actions={calendarWritable ? [newJob, newEntry] : [newJob]} />}

      <EntryModals modal={modal} rows={rows} onChange={setModal} />
    </View>
  );
}
