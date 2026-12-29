import { useCallback, useMemo, useState } from 'react';

import type { SupplyTrackingRow } from '@shared/domain/supplyTracking';
import type { CheckState } from './SupplyRows';

/** Ürün Takibi'nin toplu seçimi (tablet ve telefon). Süzgeçle görünmez olan satır seçili sayılmaz. */
export function useSupplySelection(visibleRows: readonly SupplyTrackingRow[]) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const selectedRows = useMemo(() => visibleRows.filter((row) => selected.has(row.key)), [visibleRows, selected]);

  const toggle = useCallback(
    (key: string) =>
      setSelected((current) => {
        const next = new Set(current);
        if (!next.delete(key)) next.add(key);
        return next;
      }),
    []
  );

  function toggleGroup(rows: readonly SupplyTrackingRow[], on: boolean): void {
    setSelected((current) => {
      const next = new Set(current);
      for (const row of rows) {
        if (on) next.add(row.key);
        else next.delete(row.key);
      }
      return next;
    });
  }

  function groupState(rows: readonly SupplyTrackingRow[]): CheckState {
    const count = rows.filter((row) => selected.has(row.key)).length;
    if (count === 0) return 'unchecked';
    return count === rows.length ? 'checked' : 'partial';
  }

  /** Seçimi, verilen satırlarda olanlarla sınırlar (süzgeç daraltılınca). */
  function keepOnly(rows: readonly SupplyTrackingRow[]): void {
    setSelected((current) => new Set(rows.filter((row) => current.has(row.key)).map((row) => row.key)));
  }

  /** Föye giren katmanların satırları seçimden düşer. */
  function drop(keys: ReadonlySet<string>): void {
    setSelected((current) => new Set([...current].filter((key) => !keys.has(key))));
  }

  return {
    selected,
    selectedRows,
    toggle,
    toggleGroup,
    groupState,
    keepOnly,
    drop,
    clear: () => setSelected(new Set()),
    replace: (keys: readonly string[]) => setSelected(new Set(keys)),
  };
}
