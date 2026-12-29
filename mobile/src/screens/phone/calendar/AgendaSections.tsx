import type { CalendarEntryKind } from '@shared/domain/calendarEntry';
import { CollapsibleSection } from '../CollapsibleSection';
import { AgendaList, type AgendaListProps } from './AgendaList';

const GROUP_OF: Record<CalendarEntryKind, 'appointments' | 'arrivals' | 'other'> = {
  measure: 'appointments',
  install: 'appointments',
  arrival: 'arrivals',
  other: 'other',
};
const GROUPS = [
  { key: 'appointments', title: 'Randevular' },
  { key: 'arrivals', title: 'Gelecek Ürünler' },
  { key: 'other', title: 'Diğer' },
] as const;

/** Günün kayıtları türüne göre bölümlü. Boş bölüm çizilmez; liste boş ya da bilinmiyorsa Randevular durumu yazar. */
export function AgendaSections({ scope, ...list }: AgendaListProps & { scope: 'today' | 'calendar' }) {
  const { rows } = list;
  if (rows === null || rows.length === 0) {
    return (
      <CollapsibleSection id={`${scope}.appointments`} title={GROUPS[0].title}>
        <AgendaList {...list} />
      </CollapsibleSection>
    );
  }
  const groups = GROUPS.map((group) => ({ ...group, rows: rows.filter((row) => GROUP_OF[row.entry.kind] === group.key) })).filter(
    (group) => group.rows.length > 0
  );
  return (
    <>
      {groups.map((group, index) => (
        <CollapsibleSection key={group.key} id={`${scope}.${group.key}`} title={group.title} count={group.rows.length}>
          {/* "Son güncelleme" yazısı bir kez, ilk bölümde. */}
          <AgendaList {...list} rows={group.rows} error={index === 0 ? list.error : null} />
        </CollapsibleSection>
      ))}
    </>
  );
}
