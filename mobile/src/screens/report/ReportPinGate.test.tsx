import { AppState, Text } from 'react-native';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

let mockBlur: (() => void) | undefined;
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => () => void) => require('react').useEffect(() => { mockBlur = effect(); }, [effect]),
}));
jest.mock('../shell/ScreenTopBar', () => ({ ScreenTopBar: () => null }));
jest.mock('../../components/shared/ForgotPinBox', () => ({ ForgotPinBox: () => null }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));

import { useReportPinStore } from '../../store/reportPinStore';
import { ReportPinGate } from './ReportPinGate';
import { ReportPinBox } from '../settings/ReportPinModal';

const SECRET = 'CIRO 125.000 TL';
let onAppState: (state: string) => void = () => {};
let renderer: any;

beforeEach(() => {
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, handler: (state: string) => void) => {
    onAppState = handler;
    return { remove: () => {} };
  }) as never);
});
afterEach(() => {
  act(() => renderer?.unmount());
  jest.restoreAllMocks();
});

const setPin = jest.fn(async () => {});
const clear = jest.fn(async () => {});
function render(status: 'loading' | 'off' | 'on', element = <ReportPinGate><Text>{SECRET}</Text></ReportPinGate>) {
  setPin.mockClear();
  clear.mockClear();
  useReportPinStore.setState({ status, load: async () => {}, verify: async (pin: string) => (pin === '0427' ? 'ok' : 'wrong'), setPin, clear });
  act(() => {
    renderer = create(element);
  });
}
const shown = () => JSON.stringify(renderer.toJSON()).includes(SECRET);
const text = () => JSON.stringify(renderer.toJSON());
async function type(pin: string) {
  for (const digit of pin) {
    await act(async () => {
      renderer.root.findByProps({ accessibilityRole: 'button', accessibilityLabel: digit }).props.onPress();
    });
  }
}

describe('ReportPinGate', () => {
  it('PIN yoksa rapor doğrudan açılır; durum okunurken ve PIN varken rakamlar kurulmaz', () => {
    render('off');
    expect(shown()).toBe(true);
    render('loading');
    expect(shown()).toBe(false);
    render('on');
    expect(shown()).toBe(false);
  });

  it('yanlış PIN hata gösterir, doğru PIN açar', async () => {
    render('on');
    await type('1111');
    expect(shown()).toBe(false);
    expect(text()).toContain('PIN yanlış');
    await type('0427');
    expect(shown()).toBe(true);
  });

  it('ekrandan çıkınca ve arka plana gidince yeniden kilitlenir', async () => {
    render('on');
    await type('0427');
    act(() => mockBlur?.());
    expect(shown()).toBe(false);
    await type('0427');
    expect(shown()).toBe(true);
    act(() => onAppState('background'));
    expect(shown()).toBe(false);
  });
});

describe('ReportPinBox', () => {
  it('koyma: iki giriş aynı değilse baştan, aynıysa kaydeder', async () => {
    const onClose = jest.fn();
    render('off', <ReportPinBox mode="set" onClose={onClose} />);
    await type('1234');
    await type('4321');
    expect(setPin).not.toHaveBeenCalled();
    expect(text()).toContain('aynı değil');
    await type('1234');
    await type('1234');
    expect(setPin).toHaveBeenCalledWith('1234');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('kaldırma şimdiki PIN olmadan yapılmaz', async () => {
    render('on', <ReportPinBox mode="remove" onClose={() => {}} />);
    await type('1111');
    expect(clear).not.toHaveBeenCalled();
    await type('0427');
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('değiştirme şimdiki PIN, yeni ve tekrar ister', async () => {
    render('on', <ReportPinBox mode="change" onClose={() => {}} />);
    await type('0427');
    await type('5678');
    await type('5678');
    expect(setPin).toHaveBeenCalledWith('5678');
  });
});
