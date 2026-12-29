import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { istanbulDayKey } from '@shared/domain/accountAccess';
import { isLogoDataUri, shopInitials } from '@shared/domain/catalog';
import { AppText } from '../../../components/ui/AppText';
import { AUTH_ENABLED } from '../../../remote/config';
import { useAccountReadOnly, useAuthStore } from '../../../store/authStore';
import { dayAgenda, useCalendarStore } from '../../../store/calendarStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { useReportPinStore } from '../../../store/reportPinStore';
import { TOUCH } from '../../../theme/layout';
import { AccountSheet } from '../account/AccountSheet';
import { AgendaList } from '../calendar/AgendaList';
import { CalendarNotice } from '../calendar/CalendarNotice';
import { EntryModals, type EntryModal } from '../calendar/EntryModals';
import { useAgendaRows } from '../calendar/useAgendaRows';
import { useOnFocusAndResume } from '../calendar/useOnFocusAndResume';
import { JobSection } from '../job/JobSection';
import { PhoneButton } from '../PhoneButton';
import { PhoneHeader } from '../PhoneHeader';
import { PhoneSyncBar } from './PhoneSyncBar';
import { TodayJobs } from './TodayJobs';
import { dayTitle } from './todayText';

/** Telefonun açılış ekranı: bugünün randevuları, yaklaşan teslimler, alacaklar. */
export function TodayScreen() {
  const router = useRouter();
  const { entry: wanted } = useLocalSearchParams<{ entry?: string }>();
  const readOnly = useAccountReadOnly();
  const status = useAuthStore((state) => state.status);
  const email = useAuthStore((state) => state.email);
  const shopName = useCatalogStore((state) => state.settings.shopName);
  const logo = useCatalogStore((state) => state.settings.shopLogo);
  const pinStatus = useReportPinStore((state) => state.status);
  const loadPin = useReportPinStore((state) => state.load);
  const days = useCalendarStore((state) => state.days);
  const error = useCalendarStore((state) => state.error);
  const refresh = useCalendarStore((state) => state.refresh);
  const [today, setToday] = useState(() => istanbulDayKey(Date.now()));
  const [modal, setModal] = useState<EntryModal>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pulled, setPulled] = useState(false);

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

  // Randevu bildiriminden gelindiyse (`?entry=`) o kaydın penceresi açılır.
  useEffect(() => {
    if (wanted === undefined || !rows?.some((row) => row.entry.id === wanted)) return;
    setModal({ view: 'detail', id: wanted });
    router.setParams({ entry: undefined });
  }, [wanted, rows, router]);

  const subtitle = [dayTitle(today), status?.companyName ?? shopName].filter(Boolean).join(' · ');

  return (
    <View className="flex-1 bg-surface">
      <PhoneHeader title="Bugün" subtitle={subtitle}>
        {!readOnly && <PhoneButton label="Yeni İş" onPress={() => router.push('/jobs/new')} />}
        <Pressable
          onPress={() => setMenuOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Hesap menüsü"
          className={`items-center justify-center overflow-hidden rounded-full border border-line ${isLogoDataUri(logo) ? 'bg-white' : 'bg-primary-light'}`}
          style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
        >
          {isLogoDataUri(logo) ? (
            <Image source={{ uri: logo }} resizeMode="contain" style={{ width: '80%', height: '80%' }} />
          ) : (
            <AppText className="font-sans-bold text-[15px] text-primary">{shopInitials(status?.fullName || email)}</AppText>
          )}
        </Pressable>
      </PhoneHeader>
      <CalendarNotice />

      <ScrollView
        contentContainerStyle={{ gap: 20, padding: 16 }}
        refreshControl={<RefreshControl refreshing={pulled} onRefresh={() => void pull()} />}
      >
        <PhoneSyncBar onDetails={() => setMenuOpen(true)} />
        {/* Girişsiz derlemede takvim yok (veri sunucuda). */}
        {AUTH_ENABLED && (
          <JobSection title="Randevular">
            <AgendaList
              rows={rows}
              error={error}
              fetchedAt={days[today]?.fetchedAt}
              emptyText="Bugün randevu yok."
              onOpen={(id) => setModal({ view: 'detail', id })}
              onRetry={() => void refresh()}
            />
          </JobSection>
        )}
        <TodayJobs today={today} showMoney={pinStatus === 'off'} />
      </ScrollView>

      <EntryModals modal={modal} rows={rows} onChange={setModal} />
      {menuOpen && <AccountSheet onClose={() => setMenuOpen(false)} />}
    </View>
  );
}
