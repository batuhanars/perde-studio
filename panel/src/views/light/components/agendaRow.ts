import type { CalendarEntry } from '@shared/domain/calendarEntry'
import type { Customer } from '@shared/domain/customer'

export interface AgendaRow {
  entry: CalendarEntry
  customer: Customer | null
  subject: string
  done: boolean
}
