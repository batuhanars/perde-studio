import type { WindowSketch } from '../domain/document';
import { DOC_COLORS } from './documentColors';
import { windowSketchSvg } from './windowSketch';

const ok = (text: string) => ({ text, missing: false });
const missing = { text: '?', missing: true };

function sketch(overrides: Partial<WindowSketch> = {}): WindowSketch {
  return {
    pieces: [
      { kind: 'wall', width: ok('96'), weight: 96, labels: [] },
      { kind: 'glass', width: ok('180'), weight: 180, labels: ['STOR', 'PLİSE'] },
      { kind: 'wall', width: ok('93'), weight: 93, labels: [] },
    ],
    bodyLabels: [],
    leftHeight: ok('255'),
    rightHeight: ok('258'),
    overall: ok('369'),
    ...overrides,
  };
}

describe('windowSketchSvg', () => {
  it('parça sayısı kadar ⊓ işareti, cam zemini, toplam', () => {
    const svg = windowSketchSvg(sketch());
    expect(svg.match(/data-piece=/g)).toHaveLength(3);
    expect(svg.match(/data-kind="glass"/g)).toHaveLength(1);
    expect(svg).toContain(DOC_COLORS.glassFill);
    expect(svg).toContain('Toplam 369 cm');
    expect(svg).not.toContain(DOC_COLORS.amberBg);
  });

  it('boş ölçüde ? ve kehribar renk (parça, yükseklik, toplam)', () => {
    const svg = windowSketchSvg(
      sketch({
        pieces: [{ kind: 'wall', width: missing, weight: 1, labels: [] }],
        rightHeight: missing,
        overall: missing,
      })
    );
    expect(svg).toContain('>?</text>');
    expect(svg).toContain(DOC_COLORS.amberBg);
    expect(svg).toContain(DOC_COLORS.amberBorder);
    expect(svg).toContain(DOC_COLORS.amberText);
    expect(svg).not.toContain('Toplam ?');
  });

  it('mekanik etiketi bağlı olduğu camda, alt alta', () => {
    const svg = windowSketchSvg(sketch());
    expect(svg).toContain('>STOR</text>');
    expect(svg).toContain('>PLİSE</text>');
  });

  it('parçasız pencere patlamaz; camsız mekanik gövdeye yazılır', () => {
    const svg = windowSketchSvg(
      sketch({ pieces: [], bodyLabels: ['JALUZİ'], leftHeight: missing, rightHeight: missing, overall: missing })
    );
    expect(svg).toContain('<svg');
    expect(svg.match(/data-piece=/g)).toBeNull();
    expect(svg).toContain('>JALUZİ</text>');
  });
});
