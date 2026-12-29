import { BackHandler } from 'react-native';

import { PhoneFab } from './PhoneFab';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let tree: any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const find = (label: string) => tree.root.findAll((node: any) => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')[0];
const press = (label: string) => act(() => find(label).props.onPress());

const job = jest.fn();
const visit = jest.fn();
const both = [
  { icon: 'newJob', label: 'Yeni İş', onPress: job },
  { icon: 'addAppointment', label: 'Randevu Ekle', onPress: visit },
] as const;

beforeEach(() => jest.clearAllMocks());
afterEach(() => act(() => tree.unmount()));

test('tek eylem doğrudan çalışır', () => {
  act(() => void (tree = create(<PhoneFab actions={[both[0]]} />)));
  press('Yeni İş');
  expect(job).toHaveBeenCalledTimes(1);
});

test('iki eylem + ile belirir; seçince çalışır ve kapanır', () => {
  act(() => void (tree = create(<PhoneFab actions={both} />)));
  expect(find('Randevu Ekle')).toBeUndefined();
  press('Ekle');
  press('Randevu Ekle');
  expect(visit).toHaveBeenCalledTimes(1);
  expect(job).not.toHaveBeenCalled();
  expect(find('Yeni İş')).toBeUndefined();
});

test('geri tuşu ve boşluğa dokunma yalnız düğmeleri kapatır', () => {
  let back: (() => boolean | null | undefined) | undefined;
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
    back = handler;
    return { remove: jest.fn() };
  });
  act(() => void (tree = create(<PhoneFab actions={both} />)));
  press('Ekle');
  act(() => expect(back?.()).toBe(true));
  expect(find('Yeni İş')).toBeUndefined();
  press('Ekle');
  press('Kapat');
  expect(find('Yeni İş')).toBeUndefined();
  expect(job).not.toHaveBeenCalled();
});

test('küçülünce yazı gider, ad ve işlev kalır', () => {
  act(() => void (tree = create(<PhoneFab actions={[both[0]]} compact />)));
  expect(JSON.stringify(tree.toJSON())).not.toContain('"children":["Yeni İş"]');
  press('Yeni İş');
  expect(job).toHaveBeenCalledTimes(1);
});
