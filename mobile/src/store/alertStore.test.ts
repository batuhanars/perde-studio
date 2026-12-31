import { answerAlert, AppAlert, backButtonOf, useAlertStore } from './alertStore';

const first = () => useAlertStore.getState().queue[0];

beforeEach(() => useAlertStore.setState({ queue: [] }));

it('düğme verilmeyen uyarı tek "Tamam" ile açılır', () => {
  AppAlert.alert('Yedek geri yüklendi.');
  expect(first()).toMatchObject({ title: 'Yedek geri yüklendi.', buttons: [{ text: 'Tamam' }] });
});

it('kutu kapandıktan sonra düğmenin işi bir kez yapılır', () => {
  const onPress = jest.fn(() => expect(useAlertStore.getState().queue).toEqual([]));
  AppAlert.alert('Silinsin mi?', undefined, [{ text: 'Vazgeç', style: 'cancel' }, { text: 'Sil', style: 'destructive', onPress }]);
  const { id, buttons } = first();
  answerAlert(id, buttons[1]);
  answerAlert(id, buttons[1]);
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('düğmenin açtığı ikinci kutu ve üst üste gelen uyarılar kaybolmaz', () => {
  AppAlert.alert('Bir', undefined, [{ text: 'Devam', onPress: () => AppAlert.alert('Üç') }]);
  AppAlert.alert('İki');
  answerAlert(first().id, first().buttons[0]);
  expect(useAlertStore.getState().queue.map((request) => request.title)).toEqual(['İki', 'Üç']);
});

it('geri tuşu Vazgeç ya da tek düğme sayılır; seçim zorunluysa kapatmaz', () => {
  expect(backButtonOf([{ text: 'Sil' }, { text: 'Vazgeç', style: 'cancel' }])?.text).toBe('Vazgeç');
  expect(backButtonOf([{ text: 'Tamam' }])?.text).toBe('Tamam');
  expect(backButtonOf([{ text: 'A' }, { text: 'B' }])).toBeUndefined();
});
