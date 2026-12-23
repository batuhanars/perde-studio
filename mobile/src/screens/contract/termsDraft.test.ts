import { draftAfterCommit, shownTerms } from './termsDraft';

// Tablet Canlı B2-3: ödeme şartları taslağı. `null` = kullanıcı dokunmadı.

it('dokunulmamışsa depodaki (uzaktan gelen) değer görünür', () => {
  expect(shownTerms(null, null)).toBe('');
  expect(shownTerms(null, 'Panelden')).toBe('Panelden');
});

it('yazılmışsa uzaktan gelen değer taslağı ezmez', () => {
  expect(shownTerms('yarım', 'Panelden')).toBe('yarım');
  expect(shownTerms('', 'Panelden')).toBe('');
});

it('depoya yazılan taslak artık dokunulmamış sayılır; yazılamadıysa metin kaybolmaz', () => {
  expect(draftAfterCommit('  Peşin  ', 'Peşin')).toBeNull();
  expect(draftAfterCommit('', null)).toBeNull();
  expect(draftAfterCommit('Peşin', 'Eski')).toBe('Peşin');
  expect(draftAfterCommit(null, 'Eski')).toBeNull();
});
