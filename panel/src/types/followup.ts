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

/** Sunucunun tarayıcı metninden çıkardığı sabit kodlar (`app.parse_user_agent`). */
export const WEB_DEVICES = [
  'iphone',
  'ipad',
  'android_phone',
  'android_tablet',
  'windows',
  'mac',
  'other',
] as const
export type WebDevice = (typeof WEB_DEVICES)[number]

export const WEB_BROWSERS = [
  'chrome',
  'safari',
  'edge',
  'opera',
  'samsung',
  'firefox',
  'instagram',
  'facebook',
  'google_app',
  'other',
] as const
export type WebBrowser = (typeof WEB_BROWSERS)[number]

/** `admin_company_web_devices` satırı: açık web oturumu. */
export interface CompanyWebDevice {
  memberId: string
  memberName: string
  device: WebDevice
  browser: WebBrowser
  lastSeenAt: string
}

/** `admin_web_device_summary` satırı: son 30 günde bu cihazla giren kişi sayısı. */
export interface WebDevicePeople {
  device: WebDevice
  people: number
}
