/**
 * Tuvalin kendiliğinden "Sığdır" kuralı (Tasarım Uyumu K3) — saf karar.
 *
 * Yalnız iki anda true: tuvalin ilk geçerli ölçüsü (genişlik ve yükseklik > 0)
 * geldiğinde ve seçili oda değiştiğinde. `fittedRoomId` = en son işlenmiş
 * (sığdırılmış ya da boş olduğu için atlanmış) oda. Aynı oda için sonraki
 * çağrılar (panel aç/kapa, klavye, pencere seçimi, ölçü girişi) false.
 */
export function shouldAutoFit(options: {
  fittedRoomId: string | null;
  roomId: string | null;
  viewWidth: number;
  viewHeight: number;
}): boolean {
  const { fittedRoomId, roomId, viewWidth, viewHeight } = options;
  if (roomId === null) return false;
  if (viewWidth <= 0 || viewHeight <= 0) return false;
  return fittedRoomId !== roomId;
}
