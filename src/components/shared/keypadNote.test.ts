import { KEYPAD_NOTE_HEIGHT, KEYPAD_NOTE_LINES, KEYPAD_NOTE_LINE_HEIGHT, KEYPAD_VALUE_ROW_HEIGHT, keypadNoteText, reservesKeypadNote } from './keypadNote';

describe('keypad not satırı (A1-d)', () => {
  it('yalnız hint ya da max verilen keypad yer ayırır', () => {
    expect(reservesKeypadNote({})).toBe(false);
    expect(reservesKeypadNote({ hint: () => null })).toBe(true);
    expect(reservesKeypadNote({ max: 100 })).toBe(true);
  });

  it('ayrılan satır yükseklikleri sabit ve pozitif (içerikten bağımsız sabitler)', () => {
    expect(KEYPAD_NOTE_LINE_HEIGHT).toBeGreaterThan(0);
    expect(KEYPAD_NOTE_LINES).toBe(2);
    expect(KEYPAD_NOTE_HEIGHT).toBe(KEYPAD_NOTE_LINE_HEIGHT * 2);
    expect(KEYPAD_VALUE_ROW_HEIGHT).toBeGreaterThanOrEqual(44);
  });

  it('metin önceliği: uyarı > canlı ipucu > gösterge ipucu; boşsa boş metin (satır yine yer tutar)', () => {
    expect(keypadNoteText({ overMaxText: 'En fazla %100', hintText: '= x', displayHint: 'd' })).toBe('En fazla %100');
    expect(keypadNoteText({ overMaxText: null, hintText: '= x', displayHint: 'd' })).toBe('= x');
    expect(keypadNoteText({ overMaxText: null, hintText: null, displayHint: 'd' })).toBe('d');
    expect(keypadNoteText({ overMaxText: null, hintText: null, displayHint: '' })).toBe('');
  });
});
