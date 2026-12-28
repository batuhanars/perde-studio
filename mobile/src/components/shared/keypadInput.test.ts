import { emptyKeypadState, pressKeypadKey, type KeypadState } from './keypadInput';

function type(keys: string[], start: KeypadState = emptyKeypadState(null)) {
  let state = start;
  const submitted: (number | null)[] = [];
  let done = false;
  for (const key of keys) {
    const result = pressKeypadKey(state, key);
    state = result.state;
    if (result.submit !== undefined) submitted.push(result.submit);
    done = result.done;
  }
  return { state, submitted, done };
}

describe('pressKeypadKey', () => {
  it('Tamam yazılan değeri bildirir', () => {
    expect(type(['1', '8', '0', 'Tamam'])).toMatchObject({ submitted: [180], done: true });
  });

  it('boş girişle Tamam hiçbir şey yazmaz ama biter (saklı değer korunur)', () => {
    expect(type(['Tamam'], emptyKeypadState(225))).toMatchObject({ submitted: [], done: true });
  });

  it('Sil alanı null yapar, bitmez, referans kalkar', () => {
    const result = type(['9', 'Sil'], emptyKeypadState(225));
    expect(result).toMatchObject({ submitted: [null], done: false });
    expect(result.state).toMatchObject({ a: '', op: null, b: '', referenceValue: null });
  });

  it('virgül, toplama ve mt tabletle aynı sonucu verir', () => {
    expect(type(['5', ',', '6', '0', 'Tamam']).submitted).toEqual([5.6]);
    expect(type(['1', '8', '0', '+', '5', 'Tamam']).submitted).toEqual([185]);
    expect(type(['1', ',', '8', 'Tamam'], emptyKeypadState(null, 'm')).submitted).toEqual([180]);
  });

  it('⌫ aktif terimin son karakterini siler', () => {
    expect(type(['1', '2', '⌫', 'Tamam']).submitted).toEqual([1]);
    expect(type(['1', '+', '2', '3', '⌫', 'Tamam']).submitted).toEqual([3]);
  });

  it('sınır aşılınca yazmaz ve açık kalır; sonraki tuş uyarıyı kaldırır', () => {
    let state = emptyKeypadState(null);
    for (const key of ['1', '5', '0']) state = pressKeypadKey(state, key).state;
    const rejected = pressKeypadKey(state, 'Tamam', { unitless: true, max: 100 });
    expect(rejected).toMatchObject({ done: false, state: { violation: 'max' } });
    expect(rejected.submit).toBeUndefined();
    expect(pressKeypadKey(rejected.state, '⌫').state.violation).toBeNull();
  });

  it('girdi durumunu değiştirmez (yeni nesne döner)', () => {
    const start = emptyKeypadState(null);
    pressKeypadKey(start, '1');
    expect(start.a).toBe('');
  });
});
