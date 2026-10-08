import { noteMenuLabel, noteTargetInfo } from './note';
import { createFon, createMechanical, createTul } from './product';
import type { Window } from './types';
import { createWindow } from './window';

function windowWithProducts(): Window {
  const win = createWindow([]);
  return { ...win, productLayers: [createTul(), createFon('left'), createMechanical('stor'), createMechanical('stor')] };
}

describe('noteTargetInfo (§3h)', () => {
  it('pencere: panel başlığının metni ve pencere notu', () => {
    const win = { ...createWindow([]), note: 'burası kavisli' };

    expect(noteTargetInfo(win, { kind: 'window' })).toEqual({ label: 'Pencere 1', note: 'burası kavisli' });
  });

  it('parça: Duvar / Cam etiketi ve parçanın notu', () => {
    const win = createWindow([]);
    const glass = { ...win.widthSegments[1], note: 'çift cam' };
    const withNote = { ...win, widthSegments: [win.widthSegments[0], glass, win.widthSegments[2]] };

    expect(noteTargetInfo(withNote, { kind: 'segment', segmentId: glass.id })).toEqual({ label: 'Cam', note: 'çift cam' });
    expect(noteTargetInfo(withNote, { kind: 'segment', segmentId: win.widthSegments[0].id })).toEqual({ label: 'Duvar', note: null });
  });

  it('ürün: panel etiketi (Sol Fon, Stor 2)', () => {
    const win = windowWithProducts();
    const [tul, fon, stor1, stor2] = win.productLayers;

    expect(noteTargetInfo(win, { kind: 'product', layerId: tul.id })?.label).toBe('Tül');
    expect(noteTargetInfo(win, { kind: 'product', layerId: fon.id })?.label).toBe('Sol Fon');
    expect(noteTargetInfo(win, { kind: 'product', layerId: stor1.id })?.label).toBe('Stor 1');
    expect(noteTargetInfo(win, { kind: 'product', layerId: stor2.id })?.label).toBe('Stor 2');
  });

  it('hedef yoksa null (parça/ürün silinmiş)', () => {
    const win = createWindow([]);

    expect(noteTargetInfo(win, { kind: 'segment', segmentId: 'yok' })).toBeNull();
    expect(noteTargetInfo(win, { kind: 'product', layerId: 'yok' })).toBeNull();
  });
});

describe('noteMenuLabel', () => {
  it('not yoksa "Not Ekle", varsa "Notu Düzenle"', () => {
    expect(noteMenuLabel(null)).toBe('Not Ekle');
    expect(noteMenuLabel('x')).toBe('Notu Düzenle');
  });
});
