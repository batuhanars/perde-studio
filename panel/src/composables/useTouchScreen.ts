const isTouch = useMediaQuery('(pointer: coarse)')

/** Birincil giriş parmak mı (tablet, telefon). Dokunmatik ekranlı ama fareli bilgisayar `false`. */
export function useTouchScreen() {
  return { isTouch }
}
