export type Theme = 'light' | 'dark'

export const useUiStore = defineStore('ui', () => {
  const theme = useStorage<Theme>('panel-theme', 'light')
  const sidebarCollapsed = useStorage<boolean>('panel-sidebar-collapsed', false)

  const isDark = computed(() => theme.value === 'dark')

  watch(
    theme,
    (val) => {
      document.documentElement.classList.toggle('dark', val === 'dark')
    },
    { immediate: true },
  )

  function setTheme(value: Theme): void {
    theme.value = value
  }

  function toggleTheme(): void {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
  }

  function toggleSidebar(): void {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }

  return { theme, sidebarCollapsed, isDark, setTheme, toggleTheme, toggleSidebar }
})
