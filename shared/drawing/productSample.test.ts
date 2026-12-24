import { PRODUCT_TYPES } from '../domain/productTypes';
import { layerPreviewSvg } from './layerPreviewSvg';
import { fonChoiceSample, productSamplePreview, SAMPLE_AREA } from './productSample';

describe('productSamplePreview', () => {
  it.each(PRODUCT_TYPES.map((definition) => definition.type))('%s örneği alanın içinde çizilir', (type) => {
    const { placements } = productSamplePreview(type);
    expect(placements.some((p) => p.type === type)).toBe(true);
    for (const p of placements) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x + p.width).toBeLessThanOrEqual(SAMPLE_AREA.width);
      expect(p.y + p.height).toBeLessThanOrEqual(SAMPLE_AREA.height);
    }
  });

  it('fon tarafı seçimi kendi örneğini gösterir', () => {
    expect(fonChoiceSample({ kind: 'side', label: 'Sol', side: 'left' })).toBe('fon_left');
    expect(fonChoiceSample({ kind: 'pair', label: 'Sol + Sağ' })).toBe('fon');
    expect(fonChoiceSample({ kind: 'pair', label: 'Orta', segmentId: 'w' })).toBe('fon_middle');
    const [left, right] = productSamplePreview('fon_middle').placements;
    expect(right.x + right.width).toBeCloseTo(left.x);
  });
});

describe('layerPreviewSvg', () => {
  it('kırpma kimlikleri ön ek taşır (tuvaldeki aynı perdeyle çakışmaz)', () => {
    const svg = layerPreviewSvg(productSamplePreview('fon_left'), SAMPLE_AREA, 'pre');
    expect(svg).toContain('id="clip-fon-pre-');
    expect(svg).not.toMatch(/id="clip-fon-(?!pre-)/);
  });

  it('rustik etiketi yazılmaz', () => {
    const svg = layerPreviewSvg(productSamplePreview('rustik'), SAMPLE_AREA, 'pre');
    expect(svg).toContain('data-layer="rustik"');
    expect(svg).not.toContain('<text');
  });
});
