import type { TableName, TableRowMap } from './rows';

/** Buluttan gelen tek satır: yerel biçimde (eşleme `fromCloud` yapar) + silinmişlik. */
export interface PulledRow<T extends TableName> {
  row: TableRowMap[T];
  deleted: boolean;
}

export type PulledRows = { [T in TableName]?: readonly PulledRow<T>[] };
