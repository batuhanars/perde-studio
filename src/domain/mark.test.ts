import { hasMark, MARKS, markLabel, toggleMark } from './mark';
import type { Mark } from './types';

describe('MARKS', () => {
  it('dört işaret var ve "kavisli" bunların içinde bir ŞABLON değil bir İŞARET', () => {
    expect(MARKS.map((definition) => definition.type)).toEqual([
      'curve',
      'notch',
      'radiatorGap',
      'sill',
    ]);
  });

  it('etiketler Türkçe karakterli, değerler ASCII (CLAUDE.md §2b)', () => {
    expect(markLabel('curve')).toBe('Kavis');
    expect(markLabel('notch')).toBe('Çentik');
    expect(markLabel('radiatorGap')).toBe('Kalorifer Payı');
    expect(markLabel('sill')).toBe('Eşik');
    for (const definition of MARKS) {
      expect(definition.type).toMatch(/^[a-zA-Z]+$/);
    }
  });
});

describe('toggleMark', () => {
  it('yoksa ekler', () => {
    const result = toggleMark([], 'curve');

    expect(result).toHaveLength(1);
    expect(result[0].type).toBe('curve');
    expect(hasMark(result, 'curve')).toBe(true);
  });

  it('varsa kaldırır', () => {
    const marks: Mark[] = [{ id: 'm1', type: 'curve' }];

    expect(toggleMark(marks, 'curve')).toEqual([]);
  });

  it('aynı tip iki kez eklenmez — çip aç/kapa, sayaç değil', () => {
    let marks = toggleMark([], 'sill');
    marks = toggleMark(marks, 'sill');
    marks = toggleMark(marks, 'sill');

    expect(marks.filter((mark) => mark.type === 'sill')).toHaveLength(1);
  });

  it('bir tipi kapatmak diğerlerine dokunmaz', () => {
    let marks = toggleMark([], 'curve');
    marks = toggleMark(marks, 'notch');
    marks = toggleMark(marks, 'sill');

    marks = toggleMark(marks, 'notch');

    expect(marks.map((mark) => mark.type)).toEqual(['curve', 'sill']);
  });

  it('eklenen işaretler benzersiz id alır', () => {
    let marks = toggleMark([], 'curve');
    marks = toggleMark(marks, 'notch');

    expect(new Set(marks.map((mark) => mark.id)).size).toBe(2);
  });
});
