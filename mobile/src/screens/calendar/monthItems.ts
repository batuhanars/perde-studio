import type { ComponentProps } from 'react';

import { calendarEntrySubject, type CalendarEntry, type CalendarEntryKind } from '@shared/domain/calendarEntry';
import type { DeliveryJob, DeliveryState, InstallationRow } from '@shared/domain/deliveryCalendar';
import { formatOrderNumber } from '@shared/domain/order';
import type { MaterialIcons } from '../../components/ui/Icon';

/** Ay tablosunun saf kararları (panelin `calendarItems` davranışı). */

const MONTH_NAMES = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

/** `2027-01` → `Ocak 2027`. */
export const monthTitle = (month: string): string => `${MONTH_NAMES[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

/** Aya geçince seçilen gün: bugünün ayıysa bugün, değilse ayın ilk günü. */
export const daySelectionFor = (month: string, today: string): string => (today.startsWith(month) ? today : `${month}-01`);

export interface MonthCellItem {
  key: string;
  icon: ComponentProps<typeof MaterialIcons>['name'];
  /** Kutu ve yazı sınıfları. */
  box: string;
  ink: string;
  text: string;
  done: boolean;
}

type Style = Pick<MonthCellItem, 'icon' | 'box' | 'ink'>;

const DELIVERY_STYLE: Record<DeliveryState, Style> = {
  overdue: { icon: 'error', box: 'bg-danger-bg', ink: 'text-danger-fg' },
  open: { icon: 'local-shipping', box: 'bg-primary-light', ink: 'text-primary-dark' },
  completed: { icon: 'check-circle', box: 'bg-surface-alt', ink: 'text-text-muted' },
};

const ENTRY_STYLE: Record<CalendarEntryKind, Style> = {
  measure: { icon: 'straighten', box: 'bg-add-bg', ink: 'text-primary' },
  install: { icon: 'handyman', box: 'bg-add-bg', ink: 'text-primary' },
  arrival: { icon: 'inventory-2', box: 'bg-eksik-bg', ink: 'text-eksik-dark' },
  other: { icon: 'sticky-note-2', box: 'bg-surface-alt', ink: 'text-text' },
};

/** Bir günün hücre satırları: önce montajlar, sonra teslimler, sonra kayıtlar (verilen sırayla). */
export function monthCellItems(
  jobs: readonly DeliveryJob[],
  entries: readonly CalendarEntry[],
  customerNames: ReadonlyMap<string, string>,
  brandNames: ReadonlyMap<string, string>,
  installations: readonly InstallationRow[] = []
): MonthCellItem[] {
  return [
    ...installations.map((job) => ({
      key: `montaj-${job.orderId}`,
      ...(job.state === 'completed' ? DELIVERY_STYLE.completed : ENTRY_STYLE.install),
      text: `${job.time === null ? '' : `${job.time} `}Montaj · ${job.customerName ?? '—'}`,
      done: false,
    })),
    ...jobs.map((job) => ({
      key: job.orderId,
      ...DELIVERY_STYLE[job.state],
      text: `${formatOrderNumber(job.number)} ${job.customerName ?? '—'}`,
      done: false,
    })),
    ...entries.map((entry) => {
      const subject = calendarEntrySubject(entry, customerNames.get(entry.customerId ?? ''), brandNames.get(entry.brandId ?? ''));
      const done = entry.doneAt !== null;
      return {
        key: entry.id,
        ...ENTRY_STYLE[entry.kind],
        ...(done ? { icon: 'check-circle' as const } : {}),
        text: entry.time === null ? subject : `${entry.time} ${subject}`,
        done,
      };
    }),
  ];
}

/** Hücredeki gün numarası satırı ve bir kayıt satırının yaklaşık yüksekliği (dp). */
const CELL_HEADER = 30;
const ITEM_ROW = 20;

/** Ölçülen hücre yüksekliğine sığan kayıt satırı (en az 1). */
export function maxCellItems(cellHeight: number): number {
  return Math.max(1, Math.floor((cellHeight - CELL_HEADER) / ITEM_ROW));
}

/** Sığmayan için "+N"; tek fazlalıkta "+1" yerine kaydın kendisi gösterilir. */
export function splitCellItems<T>(items: readonly T[], max: number): { shown: readonly T[]; hidden: number } {
  if (items.length <= max + 1) return { shown: items, hidden: 0 };
  return { shown: items.slice(0, max), hidden: items.length - max };
}
