import { windowWidthUnits } from '@shared/drawing/windowWidth';

import { useMeasurementStore } from '../../../store/measurementStore';
import { setReadOnlyMode } from '../../../store/writeGate';
import { clampWidth, LAYOUT } from '../../../theme/layout';
import { useQuickMeasure } from './useQuickMeasure';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

const ms = () => useMeasurementStore.getState();
let quick: ReturnType<typeof useQuickMeasure>;
let tree: ReturnType<typeof create>;

function Probe({ readOnly }: { readOnly: boolean }) {
  quick = useQuickMeasure(readOnly);
  return null;
}

const run = (action: () => void) => act(() => action());
const type = (text: string) => [...text].forEach((key) => run(() => quick.press(key)));
const win = (index = 0) => ms().rooms[0].windows[index];
const activeField = () => quick.active?.field;

beforeEach(() => {
  setReadOnlyMode(false);
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {} });
  ms().createOrder('c1');
  act(() => {
    tree = create(<Probe readOnly={false} />);
  });
});

afterEach(() => act(() => tree.unmount()));
afterAll(() => setReadOnlyMode(false));

describe('alan sırası', () => {
  it('oda eklenince ilk parça açılır; parçalar soldan sağa, sol, sağ, bitti', () => {
    run(() => quick.addRoom('Salon'));
    const [first, glass, last] = win().widthSegments;
    expect(activeField()).toEqual({ kind: 'width', segmentId: first.id });

    type('40,5');
    run(() => quick.next());
    expect(activeField()).toEqual({ kind: 'width', segmentId: glass.id });
    type('180');
    run(() => quick.next());
    expect(activeField()).toEqual({ kind: 'width', segmentId: last.id });
    type('30');
    run(() => quick.next());
    expect(activeField()).toEqual({ kind: 'height', side: 'left' });
    type('260');
    run(() => quick.next());
    expect(activeField()).toEqual({ kind: 'height', side: 'right' });
    run(() => quick.sameAsLeft());
    expect(activeField()).toEqual({ kind: 'done' });

    expect(win().widthSegments.map((segment) => segment.width)).toEqual([40.5, 180, 30]);
    expect([win().leftHeight, win().rightHeight]).toEqual([260, 260]);
  });

  it('ilk tuş kayıtlı değerin yerine yazar; "Boş geç" alanı null bırakır', () => {
    run(() => quick.addRoom('Salon'));
    type('180');
    run(() => quick.next());
    run(() => quick.open(win().id, { kind: 'width', segmentId: win().widthSegments[0].id }));
    expect(quick.text).toBe('180');
    type('9');
    expect(quick.text).toBe('9');
    run(() => quick.skip());

    expect(win().widthSegments[0].width).toBeNull();
    expect(activeField()).toEqual({ kind: 'width', segmentId: win().widthSegments[1].id });
  });

  it('yazılan sayı tuş takımı kapanınca ve ekrandan çıkınca kaydedilir', () => {
    run(() => quick.addRoom('Salon'));
    type('150');
    run(() => quick.close());
    expect(win().widthSegments[0].width).toBe(150);

    run(() => quick.open(win().id, { kind: 'height', side: 'left' }));
    type('250');
    run(() => tree.unmount());
    expect(win().leftHeight).toBe(250);
  });

  it('"Duvar yok" parçayı kaldırıp sıradaki alanı açar; Geri Al geri getirir', () => {
    run(() => quick.addRoom('Salon'));
    const [wall, glass] = win().widthSegments;
    run(() => quick.dropActiveWall());

    expect(win().widthSegments.map((segment) => segment.id)).not.toContain(wall.id);
    expect(activeField()).toEqual({ kind: 'width', segmentId: glass.id });
    expect(quick.notice?.message).toBe('Parça silindi');
    run(() => quick.notice?.undo?.());
    expect(win().widthSegments).toHaveLength(3);
  });

  it('"+ Cam" eklenen parçayı açar', () => {
    run(() => quick.addRoom('Salon'));
    run(() => quick.addSegment(win().id, 'glass'));

    expect(activeField()).toEqual({ kind: 'width', segmentId: win().widthSegments[3].id });
  });
});

describe('parça sırası', () => {
  it('parça bir öne taşınır; yazılmakta olan sayı kaydedilir, alan açık kalır', () => {
    run(() => quick.addRoom('Salon'));
    const [wall, glass, last] = win().widthSegments.map((segment) => segment.id);
    run(() => quick.open(win().id, { kind: 'width', segmentId: glass }));
    type('140');
    run(() => quick.moveSegmentUp(win().id, glass));

    expect(win().widthSegments.map((segment) => segment.id)).toEqual([glass, wall, last]);
    expect(win().widthSegments[0].width).toBe(140);
    expect(activeField()).toEqual({ kind: 'width', segmentId: glass });
  });
});

describe('pencere ve Geri Al', () => {
  it('"Aynısından" sonrası Geri Al kopyayı kaldırır; yeni düzenlemede Geri Al kapanır', () => {
    run(() => quick.addRoom('Salon'));
    run(() => quick.copyWindow(win().id));
    expect(ms().rooms[0].windows).toHaveLength(2);
    expect(quick.notice?.message).toBe('Pencere kopyalandı');
    run(() => quick.notice?.undo?.());
    expect(ms().rooms[0].windows).toHaveLength(1);

    run(() => quick.removeWindow(win().id));
    expect(quick.notice?.message).toBe('Pencere silindi');
    run(() => quick.addWindow());
    expect(quick.notice).toBeNull();
  });

  it('telefonda eklenen pencereler tablette üst üste binmez', () => {
    run(() => quick.addRoom('Salon'));
    run(() => quick.addWindow());
    run(() => quick.copyWindow(win().id));

    for (const screenWidth of [600, 1280, 2000]) {
      const box = clampWidth(screenWidth, LAYOUT.windowBox);
      const windows = ms().rooms[0].windows;
      for (let i = 1; i < windows.length; i += 1) {
        const previousRight = windows[i - 1].canvasPosition.x + windowWidthUnits(windows[i - 1], box);
        expect(windows[i].canvasPosition.x).toBeGreaterThanOrEqual(previousRight);
      }
    }
  });
});

describe('salt okunur', () => {
  it('tuş takımı açılmaz; açıkken salt okunura düşerse yazılan atılır', () => {
    run(() => quick.addRoom('Salon'));
    type('150');
    run(() => tree.update(<Probe readOnly />));

    expect(quick.active).toBeNull();
    run(() => quick.open(win().id, { kind: 'height', side: 'left' }));
    expect(quick.active).toBeNull();
    expect(win().widthSegments[0].width).toBeNull();
  });
});
