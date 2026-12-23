import type { SupplyMark } from '../domain/supplyMarking';
import { splitSupplyWrite, supplyDoneMessage, supplyRowCount, supplySkippedMessage } from './supplyWrite';

const layerMark = (orderId: string, layerId: string): SupplyMark =>
  ({ orderId, row: layerId, target: { kind: 'layer', layerId }, from: 'ordered', to: 'in_shop' });
const variantMark = (orderId: string, layerId: string, addonId: string): SupplyMark =>
  ({ orderId, row: layerId, target: { kind: 'addon', layerId, addonId }, from: 'ordered', to: 'in_shop' });

describe('supplyWrite', () => {
  const marks = [layerMark('a', 'l1'), variantMark('a', 'l1', 'v1'), layerMark('b', 'l2'), layerMark('c', 'l3'), layerMark('c', 'l4')];

  it('tutuşsuz iş ve sunucunun reddettiği satır atlananlara girer, kalanı yazılmış sayılır', () => {
    const { written, skipped } = splitSupplyWrite(marks, new Set(['b']), [{ table: 'product_layers', id: 'l4', reason: 'edit_held' }]);
    expect(written.map((mark) => mark.row)).toEqual(['l1', 'l1', 'l3']);
    expect(supplyRowCount(written)).toBe(2);
    expect(skipped).toEqual([{ orderId: 'b', held: true, rows: ['l2'] }, { orderId: 'c', held: true, rows: ['l4'] }]);
  });

  it('metinler', () => {
    expect(supplySkippedMessage(24, 'Ayşe Yılmaz', { held: true, rows: ['1', '2'] }))
      .toBe('#24 Ayşe Yılmaz işi başka yerde düzenleniyor, 2 ürün değişmedi');
    expect(supplySkippedMessage(3, 'Ali', { held: false, rows: ['1'] })).toBe('#3 Ali işinde 1 ürün kaydedilemedi');
    expect(supplyDoneMessage(4, 'in_shop')).toBe('4 ürün "Mağazada" olarak işaretlendi');
  });
});
