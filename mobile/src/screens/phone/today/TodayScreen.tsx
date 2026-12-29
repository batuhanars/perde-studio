import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Image, Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { istanbulDayKey } from '@shared/domain/accountAccess';
import { calendarEntrySubject } from '@shared/domain/calendarEntry';
import { isLogoDataUri, shopInitials } from '@shared/domain/catalog';
import { AppText } from '../../../components/ui/AppText';
import { AUTH_ENABLED } from '../../../remote/config';
import { useAccountReadOnly, useAuthStore } from '../../../store/authStore';
import { todayAgenda, useCalendarStore } from '../../../store/calendarStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { useCustomerStore } from '../../../store/customerStore';
import { useReportPinStore } from '../../../store/reportPinStore';
import { TOUCH } from '../../../theme/layout';
import { AccountSheet } from '../account/AccountSheet';
import { PhoneButton } from '../PhoneButton';
import { PhoneHeader } from '../PhoneHeader';
import { EntrySheet, type AgendaRow } from './EntrySheet';
import { PhoneSyncBar } from './PhoneSyncBar';
import { TodayAgenda } from './TodayAgenda';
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
  const brands = useCatalogStore((state) => state.brands);
  const customers = useCustomerStore((state) => state.customers);
  const pinStatus = useReportPinStore((state) => state.status);
  const loadPin = useReportPinStore((state) => state.load);
  const cache = useCalendarStore((state) => state.cache);
  const error = useCalendarStore((state) => state.error);
  const refresh = useCalendarStore((state) => state.refresh);
  const [today, setToday] = useState(() => istanbulDayKey(Date.now()));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pulled, setPulled] = useState(false);

  // Açılışta ve öne gelince: gün yeniden okunur, liste yenilenir.
  useFocusEffect(
    useCallback(() => {
      const run = () => {
        setToday(istanbulDayKey(Date.now()));
        void refresh();
      };
      run();
      const subscription = AppState.addEventListener('change', (next) => {
        if (next === 'active') run();
      });
      return () => subscription.remove();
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

  const rows = useMemo<AgendaRow[] | null>(() => {
    const entries = todayAgenda(cache, today);
    if (entries === null) return null;
    return entries.map((entry) => {
      const customer = customers.find((candidate) => candidate.id === entry.customerId) ?? null;
      const brand = brands.find((candidate) => candidate.id === entry.brandId)?.name;
      return { entry, customer, subject: calendarEntrySubject(entry, customer?.name, brand) };
    });
  }, [cache, today, customers, brands]);
  const selected = rows?.find((row) => row.entry.id === selectedId) ?? null;

  // Randevu bildiriminden gelindiyse (`?entry=`) o kaydın penceresi açılır.
  useEffect(() => {
    if (wanted === undefined || !rows?.some((row) => row.entry.id === wanted)) return;
    setSelectedId(wanted);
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

      <ScrollView
        contentContainerStyle={{ gap: 20, padding: 16 }}
        refreshControl={<RefreshControl refreshing={pulled} onRefresh={() => void pull()} />}
      >
        <PhoneSyncBar onDetails={() => setMenuOpen(true)} />
        {/* Girişsiz derlemede takvim yok (veri sunucuda). */}
        {AUTH_ENABLED && (
          <TodayAgenda
            rows={rows}
            error={error}
            fetchedAt={cache?.fetchedAt ?? null}
            onOpen={setSelectedId}
            onRetry={() => void refresh()}
          />
        )}
        <TodayJobs today={today} showMoney={pinStatus === 'off'} />
      </ScrollView>

      {selected !== null && <EntrySheet row={selected} onClose={() => setSelectedId(null)} />}
      {menuOpen && <AccountSheet onClose={() => setMenuOpen(false)} />}
    </View>
  );
}
