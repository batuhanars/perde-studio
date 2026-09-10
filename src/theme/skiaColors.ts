/**
 * Skia çizim renkleri (G3, contract §1 + §7e).
 *
 * `@shopify/react-native-skia`'nın `<Canvas>` geometrisi NativeWind
 * `className` sistemine dahil değil — Skia kendi çizim API'siyle çalışır,
 * `color` prop'u düz bir renk değeri bekler (RN `View`/`Text` gibi
 * className/style üzerinden token okuyamaz). Bu, contract'ın kilitli
 * kararı gereği zaten ayrı bir katman (Skia şekil çizer, RN sayı/dokunma
 * çizer) — kaçınılmaz bir istisna, "hex yazma" kuralının ihlali değil.
 *
 * Tek kaynak yine `tailwind.config.js`: buradaki değerler oradaki
 * karşılık gelen token'ın BİREBİR kopyası. `tailwind.config.js`'te o token
 * değişirse burası da güncellenmeli.
 */
export const SKIA_COLORS = {
  /** Pencere çerçevesi ve parçalar arası dikey ayırıcılar — tailwind `text` token'ı. */
  frame: '#14201F',
} as const;
