import { createTapTracker } from './tapTracker';

function setup() {
  let time = 1000;
  const tracker = createTapTracker(() => time);
  const tap = (x = 100, y = 100) => {
    tracker.start(x, y, 1);
    return tracker.end(x, y);
  };
  return { tracker, tap, wait: (ms: number) => (time += ms) };
}

describe('tapTracker', () => {
  it('iki hızlı ve yakın dokunma çift dokunmadır', () => {
    const { tap, wait } = setup();
    expect(tap()).toBe(false);
    wait(150);
    expect(tap(105, 96)).toBe(true);
    wait(100);
    expect(tap()).toBe(false); // üçüncü dokunma yeni bir çiftin ilki
  });

  it('geç ya da uzak ikinci dokunma sayılmaz', () => {
    const { tap, wait } = setup();
    tap();
    wait(500);
    expect(tap()).toBe(false);
    wait(100);
    expect(tap(250, 100)).toBe(false);
  });

  it('kaydırma ve iki parmak dokunma sayılmaz', () => {
    const { tracker, tap, wait } = setup();
    tap();
    wait(100);
    tracker.start(100, 100, 1);
    tracker.move(150, 100, 1);
    expect(tracker.end(150, 100)).toBe(false);
    wait(50);
    expect(tap()).toBe(false);
    wait(50);
    tracker.start(100, 100, 2);
    expect(tracker.end(100, 100)).toBe(false);
  });

  it('ölçü kutusuna dokunuş (cancel) çift dokunma zincirine girmez, sıra hangisi olursa olsun', () => {
    const { tracker, tap, wait } = setup();
    tap();
    tracker.cancel(); // onPress, onTouchEnd'den SONRA
    wait(150);
    expect(tap()).toBe(false);
    wait(1000);
    tracker.start(100, 100, 1);
    tracker.cancel(); // onPress, onTouchEnd'den ÖNCE
    tracker.end(100, 100);
    wait(150);
    expect(tap()).toBe(false);
  });
});
