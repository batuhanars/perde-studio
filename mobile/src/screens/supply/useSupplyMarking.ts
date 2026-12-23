import { useState } from 'react';

import { planSupplyMarks, planSupplyUndo, type SupplyMark, type SupplyMarkTarget } from '@shared/domain/supplyMarking';
import { supplyStatusLabel, type SupplyStatus } from '@shared/domain/supplyStatus';
import {
  supplyChangedElsewhereMessage,
  supplyDoneMessage,
  supplyRowCount,
  supplySkippedMessage,
  supplyUndoneMessage,
  type SupplySkip,
} from '@shared/sync/supplyWrite';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';

export interface SupplyOutcome {
  done: string | null;
  warnings: string[];
  /** Geri Al için yazılan değişiklikler. */
  written: SupplyMark[];
}

function skippedMessages(skipped: readonly SupplySkip[]): string[] {
  const { orders } = useMeasurementStore.getState();
  const { customers } = useCustomerStore.getState();
  return skipped.map((skip) => {
    const order = orders.find((candidate) => candidate.id === skip.orderId);
    const customer = customers.find((candidate) => candidate.id === order?.customerId);
    return supplySkippedMessage(order?.number ?? 0, customer?.name ?? '', skip);
  });
}

/**
 * İşaretleme ve Geri Al: plan ve metinler `shared/`da, yazım tek store eylemi (`markSupply`). Yazım bir sonraki
 * turda yapılır ki düğmenin pasifleştiği kare önce çizilsin.
 */
export function useSupplyMarking() {
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<SupplyOutcome | null>(null);

  function later(action: () => void): void {
    if (busy) return;
    setBusy(true);
    setTimeout(() => {
      try {
        action();
      } finally {
        setBusy(false);
      }
    }, 0);
  }

  /** `onDone` yazılamayan seçili satırların kimliklerini alır (seçili kalırlar). */
  function mark(selection: readonly SupplyMarkTarget[], status: SupplyStatus, onDone: (skippedRows: string[]) => void): void {
    later(() => {
      const state = useMeasurementStore.getState();
      const marks = planSupplyMarks(state.orders, selection, status);
      if (marks.length === 0) {
        setOutcome({ done: `Seçilen ürünler zaten ${supplyStatusLabel(status)}.`, warnings: [], written: [] });
        onDone([]);
        return;
      }
      const { written, skipped } = state.markSupply(marks);
      setOutcome({
        done: written.length > 0 ? supplyDoneMessage(supplyRowCount(written), status) : null,
        warnings: skippedMessages(skipped),
        written,
      });
      onDone(skipped.flatMap((skip) => skip.rows));
    });
  }

  /** Eski durumlarına döndürür; arada değişen satıra dokunmaz. */
  function undo(): void {
    const previous = outcome?.written ?? [];
    if (previous.length === 0) return;
    later(() => {
      const state = useMeasurementStore.getState();
      const marks = planSupplyUndo(state.orders, previous);
      const changed = supplyRowCount(previous) - supplyRowCount(marks);
      const { written, skipped } = state.markSupply(marks);
      setOutcome({
        done: written.length > 0 ? supplyUndoneMessage(supplyRowCount(written)) : null,
        warnings: [...skippedMessages(skipped), ...(changed > 0 ? [supplyChangedElsewhereMessage(changed)] : [])],
        written: [],
      });
    });
  }

  return { busy, outcome, mark, undo, dismiss: () => setOutcome(null) };
}
