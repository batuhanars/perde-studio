/** Yönetici takip ekranları: kullanım durumu, görüşme notları, hatırlatma. */
export interface CompanyUsage {
  companyId: string
  /** Tabletin ya da panelin en son açıldığı an; hiç girilmediyse `null`. */
  lastUsedAt: string | null
  lastOrderAt: string | null
}

export interface CompanyNote {
  id: string
  body: string
  /** YYYY-MM-DD */
  remindOn: string | null
  doneAt: string | null
  createdAt: string
}

export interface CompanyNoteInput {
  id: string
  companyId: string
  body: string
  remindOn: string | null
}

export interface DueReminder {
  id: string
  companyId: string
  companyName: string
  body: string
  remindOn: string
}
