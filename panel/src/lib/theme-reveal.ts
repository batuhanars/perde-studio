const DURATION = 500
const SWITCHING_CLASS = 'theme-switching'

/** Yeni temayı `origin` öğesinin ortasından büyüyen bir daireyle açar. */
export async function revealTheme(change: () => void, origin?: Element | null): Promise<void> {
  const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || isReduced) return change()

  const { innerWidth: width, innerHeight: height } = window
  const rect = origin?.getBoundingClientRect()
  const x = rect ? rect.x + rect.width / 2 : width / 2
  const y = rect ? rect.y + rect.height / 2 : 0
  const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y))

  const root = document.documentElement
  // Renk geçişi olan öğeler dairenin içinde eski renkten başlamasın
  root.classList.add(SWITCHING_CLASS)
  const transition = document.startViewTransition(async () => {
    change()
    await nextTick()
  })
  try {
    await transition.ready
    root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: DURATION, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' },
    )
  } catch {
    // Tarayıcı geçişi atlayabilir (örn. sekme arka planda); tema yine de değişmiştir
  } finally {
    root.classList.remove(SWITCHING_CLASS)
  }
}
