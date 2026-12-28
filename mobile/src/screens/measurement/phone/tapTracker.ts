const DOUBLE_TAP_MS = 320;
const MOVE_SLOP = 10;
const DOUBLE_TAP_DISTANCE = 32;
/** `onPress` ile `onTouchEnd` aynı dokunuşta bu süre içinde gelir. */
const CANCEL_WINDOW_MS = 80;

/**
 * Çift dokunma ayrımı. Ham dokunma olaylarından beslenir, hiçbir hareketi yakalamaz: tek dokunuşlar alttaki
 * ölçü kutularına olduğu gibi gider. Ölçü kutusuna dokunuş `cancel` ile zincirden çıkar.
 */
export function createTapTracker(now: () => number = Date.now) {
  let press: { x: number; y: number } | null = null;
  let last: { x: number; y: number; at: number } | null = null;
  let cancelledAt = Number.NEGATIVE_INFINITY;

  return {
    start(x: number, y: number, touches: number) {
      press = touches === 1 ? { x, y } : null;
      if (press === null) last = null;
    },
    move(x: number, y: number, touches: number) {
      if (press !== null && (touches > 1 || Math.hypot(x - press.x, y - press.y) > MOVE_SLOP)) {
        press = null;
        last = null;
      }
    },
    /** Bu dokunuş bir çift dokunmayı tamamladıysa `true`. */
    end(x: number, y: number): boolean {
      const at = now();
      if (press === null || at - cancelledAt < CANCEL_WINDOW_MS) return false;
      press = null;
      const double = last !== null && at - last.at < DOUBLE_TAP_MS && Math.hypot(x - last.x, y - last.y) < DOUBLE_TAP_DISTANCE;
      last = double ? null : { x, y, at };
      return double;
    },
    cancel() {
      cancelledAt = now();
      last = null;
    },
  };
}
