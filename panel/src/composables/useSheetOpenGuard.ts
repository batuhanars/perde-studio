/**
 * Tetikleyici düğmeden açılan Sheet'in açılış anında kendi kendine kapanmasını önler.
 *
 * Kök neden: reka-ui `DismissableLayer`, odak içerik dışına düşerse (`focusOutside`) ya da içerik dışında bir
 * işaretçi olayı olursa (`pointerDownOutside`) pencereyi kapatır. Tıklanan düğme odaklı kalır; pencere ağ
 * beklemeden (tamamlanmış siparişte claim yok) tıklamayla aynı turda açılınca ilk odak hareketi "dışarı" sayılıp
 * pencere hemen kapanabiliyordu. Zamanlamaya (`setTimeout`) güvenmek yerine: odak kayması hiç kapatma nedeni
 * sayılmaz (odak tuzağı zaten içeride tutar), işaretçi ise yalnız açan düğmeye gelirse yoksayılır. Gerçek dışarı
 * tıklama (örtü) ve Esc aynen kapatır.
 */
export function useSheetOpenGuard(isOpen: () => boolean) {
  let opener: Element | null = null

  watch(
    isOpen,
    (open) => {
      opener = open ? document.activeElement : null
    },
    { flush: 'sync' },
  )

  function onFocusOutside(event: Event): void {
    event.preventDefault()
  }

  function onPointerDownOutside(event: CustomEvent<{ originalEvent: PointerEvent }>): void {
    const target = event.detail.originalEvent.target
    if (opener !== null && target instanceof Node && opener.contains(target)) event.preventDefault()
  }

  return { onFocusOutside, onPointerDownOutside }
}
