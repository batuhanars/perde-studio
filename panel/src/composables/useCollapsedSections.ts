/** Sade Bugün'de kapatılan bölümler; yalnız bu cihazda durur. Ekran + bölüm: Takvim ayrı seçim tutar. */
export type SectionId =
  `${'today' | 'calendar'}.${'appointments' | 'arrivals' | 'other' | 'deliveries' | 'installations' | 'receivables'}`

const STORAGE_KEY = 'panel-collapsed-sections'

function readCollapsed(): readonly string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string')
      : []
  } catch {
    return [] // okunamazsa hepsi açık
  }
}

const collapsed = ref(readCollapsed())

export function useCollapsedSections() {
  const isOpen = (id: SectionId) => !collapsed.value.includes(id)

  function toggle(id: SectionId): void {
    collapsed.value = isOpen(id)
      ? [...collapsed.value, id]
      : collapsed.value.filter((item) => item !== id)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(collapsed.value))
    } catch {
      // saklanamazsa seçim bu açılışta geçerli kalır
    }
  }

  return { isOpen, toggle }
}
