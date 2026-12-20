import { fabricPriceToRow, fabricToRow } from '../persistence/rows';
import type { Fabric } from '../domain/catalog';
import type { LocalRowEntry } from './pushPayload';

/**
 * Katalog kaydını yazılacak satır girdilerine çevirir (Web D8): `fabrics` + `fabric_prices` (birim fiyat ayrı tabloda).
 * `previous` verilirse düzenlemedir: her satıra `before` konur, buluta yalnız değişen sütunlar gider. Kaldırma da
 * sıradan bir güncellemedir (`archived_at` dolar); katalogda silme yoktur, `deleted` hiç yazılmaz.
 */
export function fabricWriteEntries(fabric: Fabric, previous?: Fabric): LocalRowEntry[] {
  return [
    { table: 'fabrics', id: fabric.id, row: fabricToRow(fabric), before: previous ? fabricToRow(previous) : undefined },
    { table: 'fabric_prices', id: fabric.id, row: fabricPriceToRow(fabric), before: previous ? fabricPriceToRow(previous) : undefined },
  ];
}
