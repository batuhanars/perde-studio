import { TEMPLATES, createSegmentsForTemplate, getTemplateDefinition } from './template';
import type { TemplateType } from './types';

describe('TEMPLATES', () => {
  it('types.ts TemplateType ile birebir beş şablon içerir', () => {
    const types = TEMPLATES.map((t) => t.type).sort();
    const expected: TemplateType[] = ['balconyDoor', 'blank', 'corner', 'stepped', 'straight'].sort() as TemplateType[];
    expect(types).toEqual(expected);
  });
});

describe('getTemplateDefinition — başlangıç parça sayısı (contract §7d, çıkarım)', () => {
  const cases: Array<[TemplateType, number]> = [
    ['straight', 1],
    ['balconyDoor', 2],
    ['stepped', 2],
    ['corner', 2],
    ['blank', 0],
  ];

  it.each(cases)('%s şablonu %i parça ile başlar', (type, count) => {
    expect(getTemplateDefinition(type).initialSegmentCount).toBe(count);
  });
});

describe('createSegmentsForTemplate', () => {
  it('üretilen parçalar width: null ve name: null doğar', () => {
    const segments = createSegmentsForTemplate('balconyDoor');
    expect(segments).toHaveLength(2);
    for (const segment of segments) {
      expect(segment.width).toBeNull();
      expect(segment.name).toBeNull();
    }
  });

  it('blank şablonu parçasız doğar', () => {
    expect(createSegmentsForTemplate('blank')).toEqual([]);
  });

  it('parçalar benzersiz id ile ve 0..n-1 sırasıyla doğar', () => {
    const segments = createSegmentsForTemplate('corner');
    const ids = segments.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(segments.map((s) => s.sortIndex)).toEqual([0, 1]);
  });
});
