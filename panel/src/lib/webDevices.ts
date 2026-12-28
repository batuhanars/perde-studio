import {
  WEB_BROWSERS,
  WEB_DEVICES,
  type WebBrowser,
  type WebDevice,
  type WebDevicePeople,
} from '@/types/followup'

/** Panelin tanımadığı yeni bir kod gelirse "Diğer" yazılır. */
export const parseWebDevice = (value: unknown): WebDevice =>
  WEB_DEVICES.find((d) => d === value) ?? 'other'
export const parseWebBrowser = (value: unknown): WebBrowser =>
  WEB_BROWSERS.find((b) => b === value) ?? 'other'

export type WebDeviceGroup = 'phone' | 'computer' | 'tablet' | 'other'

/** iPad kendini Mac olarak tanıtır ve ayrılamaz; `mac` bilgisayarda sayılır. */
const GROUPS: readonly { group: WebDeviceGroup; devices: readonly WebDevice[] }[] = [
  { group: 'phone', devices: ['iphone', 'android_phone'] },
  { group: 'computer', devices: ['windows', 'mac'] },
  { group: 'tablet', devices: ['ipad', 'android_tablet'] },
  { group: 'other', devices: ['other'] },
]

export interface WebDeviceGroupRow {
  group: WebDeviceGroup
  people: number
  devices: WebDevicePeople[]
}

/** Genel Bakış özeti. Telefon, bilgisayar ve tablet hep görünür; "Diğer" yalnız varsa. */
export function groupWebDevices(rows: readonly WebDevicePeople[]): WebDeviceGroupRow[] {
  return GROUPS.map(({ group, devices }) => {
    const found = rows.filter((r) => r.people > 0 && devices.includes(r.device))
    return { group, people: found.reduce((sum, r) => sum + r.people, 0), devices: found }
  }).filter((g) => g.group !== 'other' || g.people > 0)
}
