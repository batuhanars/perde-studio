import {
  CircleAlert,
  CircleCheck,
  Hammer,
  PackageCheck,
  Ruler,
  Send,
  StickyNote,
  Truck,
} from 'lucide-vue-next'
import type { Component } from 'vue'
import type { CalendarEntry, CalendarEntryKind } from '@shared/domain/calendarEntry'
import type { DeliveryJob, InstallationRow } from '@shared/domain/deliveryCalendar'
import { formatOrderNumber } from '@shared/domain/order'
import type { SupplyOrderDay } from '@shared/domain/supplyTracking'

/** Takvimdeki satır türleri: teslim ve ürün siparişi işlerden gelir, diğerleri elle girilir. */
export type CalendarItemType = 'delivery' | CalendarEntryKind | 'supply'
export const CALENDAR_ITEM_TYPES: readonly CalendarItemType[] = [
  'delivery',
  'measure',
  'install',
  'arrival',
  'other',
  'supply',
]

/** Türün ikonu ve rengi: takvim satırında ve süzgeç çipinde aynı. */
export const ITEM_STYLE: Record<CalendarItemType, { icon: Component; tone: string }> = {
  delivery: { icon: Truck, tone: 'bg-alert-info-bg text-alert-info' },
  measure: {
    icon: Ruler,
    tone: 'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200',
  },
  install: { icon: Hammer, tone: 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200' },
  arrival: { icon: PackageCheck, tone: 'bg-alert-warning-bg text-alert-warning' },
  other: { icon: StickyNote, tone: 'bg-muted text-foreground' },
  supply: { icon: Send, tone: 'bg-muted text-muted-foreground' },
}

export interface CalendarItem {
  key: string
  icon: Component
  tone: string
  text: string
  /** Ekran okuyucu ve ipucu: türü ve durumu da söyler. */
  label: string
  done: boolean
  /** Montaj satırı: dar ekrandaki listede "ara" düğmesi. */
  call?: { name: string; phone: string }
  /** Tıklayınca: işe gider, kaydı açar ya da Ürün Takibi'ne gider. */
  target:
    { kind: 'order'; id: string } | { kind: 'entry'; entry: CalendarEntry } | { kind: 'supply' }
}

type Translate = (key: string, values?: Record<string, unknown>) => string

export function deliveryItem(job: DeliveryJob, t: Translate): CalendarItem {
  const text = `${formatOrderNumber(job.number)} ${job.customerName ?? '—'}`
  const style = {
    overdue: { icon: CircleAlert, tone: 'bg-alert-error-bg text-alert-error' },
    open: ITEM_STYLE.delivery,
    completed: { icon: CircleCheck, tone: 'bg-alert-success-bg text-alert-success' },
  }[job.state]
  return {
    key: job.orderId,
    ...style,
    text,
    label: `${text}, ${t(`calendar.state.${job.state}`)}`,
    done: false,
    target: { kind: 'order', id: job.orderId },
  }
}

/** İşten türeyen montaj günü ("Montaj · Müşteri"); elle girilen montaj randevularıyla aynı süzgeçte. */
export function installationItem(job: InstallationRow, t: Translate): CalendarItem {
  const item = deliveryItem(job, t)
  const name = `${t('calendar.type.install')} · ${job.customerName ?? '—'}`
  const text = [job.time, name].filter(Boolean).join(' ')
  return {
    ...item,
    ...(job.state === 'open' ? ITEM_STYLE.install : {}),
    key: `install-${job.orderId}`,
    text,
    ...(job.phone ? { call: { name: job.customerName ?? '—', phone: job.phone } } : {}),
    label: job.state === 'completed' ? `${text}, ${t(`calendar.state.${job.state}`)}` : text,
  }
}

export function entryItem(
  entry: CalendarEntry,
  names: { customer?: string; brand?: string },
  t: Translate,
): CalendarItem {
  const type = t(`calendar.type.${entry.kind}`)
  const subject = names.customer ?? ([names.brand, entry.title].filter(Boolean).join(', ') || '—')
  const done = entry.doneAt !== null
  const text = [entry.time, subject].filter(Boolean).join(' ')
  return {
    key: entry.id,
    icon: done ? CircleCheck : ITEM_STYLE[entry.kind].icon,
    tone: ITEM_STYLE[entry.kind].tone,
    text,
    label: `${type}: ${text}${done ? `, ${t('calendar.done')}` : ''}`,
    done,
    target: { kind: 'entry', entry },
  }
}

export function supplyItem(day: string, group: SupplyOrderDay, t: Translate): CalendarItem {
  const text = t('calendar.supplyText', { name: group.name, count: group.count })
  return {
    key: `supply-${day}-${group.key}`,
    ...ITEM_STYLE.supply,
    text,
    label: `${t('calendar.type.supply')}: ${text}`,
    done: false,
    target: { kind: 'supply' },
  }
}
