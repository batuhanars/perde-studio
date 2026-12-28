import { planPages } from './pdfPages';

const base = { start: 0, end: 250, pageHeight: 100, keep: [], breaks: [] };

test('sığan belge tek sayfadır', () => {
  expect(planPages({ ...base, end: 100 })).toEqual([{ start: 0, end: 100 }]);
});

test('uzun belge sayfa yüksekliğinde bölünür, içerik atlanmaz', () => {
  expect(planPages(base)).toEqual([
    { start: 0, end: 100 },
    { start: 100, end: 200 },
    { start: 200, end: 250 },
  ]);
});

test('bölünmez kutu sonraki sayfaya geçer', () => {
  expect(planPages({ ...base, end: 150, keep: [{ top: 90, bottom: 120 }] })).toEqual([
    { start: 0, end: 90 },
    { start: 90, end: 150 },
  ]);
});

test('başlık ardından gelen kutuyla birlikte geçer', () => {
  const keep = [{ top: 80, bottom: 96 }, { top: 95, bottom: 130 }];
  expect(planPages({ ...base, end: 150, keep })[0]).toEqual({ start: 0, end: 80 });
});

test('sayfadan uzun kutu bölünür, döngüye girmez', () => {
  expect(planPages({ ...base, keep: [{ top: 10, bottom: 240 }] })).toHaveLength(3);
});

test('zorunlu sayfa başı kısa bölümü de ayırır', () => {
  expect(planPages({ ...base, end: 90, breaks: [40] })).toEqual([
    { start: 0, end: 40 },
    { start: 40, end: 90 },
  ]);
});
