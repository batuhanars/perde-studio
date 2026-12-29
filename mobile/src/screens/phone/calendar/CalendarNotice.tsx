import { useEffect } from 'react';

import { AppText } from '../../../components/ui/AppText';
import { useCalendarStore } from '../../../store/calendarStore';

const NOTICE_MS = 4_000;

/** Takvim yazmasının kısa başarı sözü. */
export function CalendarNotice() {
  const notice = useCalendarStore((state) => state.notice);
  useEffect(() => {
    if (notice === null) return;
    const timer = setTimeout(() => useCalendarStore.getState().setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  if (notice === null) return null;
  return (
    <AppText accessibilityLiveRegion="polite" className="bg-primary-light px-4 py-2 font-sans-bold text-[14.5px] text-primary">
      {notice}
    </AppText>
  );
}
