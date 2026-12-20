import type { Order } from '../domain/order';
import { orderChangeRows } from './orderRowsDiff';
import type { LocalRowEntry } from './pushPayload';

/**
 * Panel ölçü düzenleyicisinin TEK SIRA yazma kuyruğu (Web D4a3): saf, Vue'suz; yazma işlevi dışarıdan verilir.
 *
 * Düzenleme anında yerel taslağa uygulanır (`edit`); kuyruk `lastSaved` ile taslak arasındaki farkı `orderChangeRows`
 * ile yazar. Uçuşta yazma varken yeni değişiklikler yalnız taslağa girer, yazma bitince TEK seferde yeni farkla gider.
 * Başarıda `lastSaved` = o yazmanın gönderildiği taslak. Hata: durum `failed`, taslak korunur, sonraki düzenlemeler taslağa
 * eklenmeye devam eder ama kendiliğinden yazılmaz; `retry()` yeniden dener.
 */
export type WriteStatus = 'idle' | 'saving' | 'saved' | 'failed';

export interface WriteQueueState {
  status: WriteStatus;
  /** Taslakta henüz yazılmamış değişiklik var (uçuştaki yazma ya da hata dahil). */
  dirty: boolean;
  /** Son yazmanın hatası (`failed` iken). */
  error: unknown;
}

export interface WriteQueue {
  readonly draft: Order;
  readonly lastSaved: Order;
  state(): WriteQueueState;
  /** Taslağı değiştirir ve (hata yoksa) yazmayı başlatır. */
  edit(next: Order): void;
  /** Bekleyen her şey yazılıncaya ya da hata alınıncaya kadar bekler; `true` = hepsi yazıldı. */
  flush(): Promise<boolean>;
  /** Hatadan sonra yeniden dener (`flush` ile aynı, hata durumunu temizler). */
  retry(): Promise<boolean>;
}

export function createWriteQueue(
  initial: Order,
  write: (rows: LocalRowEntry[]) => Promise<void>,
  onChange: (state: WriteQueueState) => void = () => undefined
): WriteQueue {
  let saved = initial;
  let draft = initial;
  let status: WriteStatus = 'idle';
  let error: unknown = null;
  let running: Promise<boolean> | null = null;

  const isDirty = () => draft !== saved && orderChangeRows(saved, draft).length > 0;
  const state = (): WriteQueueState => ({ status, dirty: status === 'saving' || status === 'failed' ? true : isDirty(), error });
  const publish = () => onChange(state());

  async function loop(): Promise<boolean> {
    for (;;) {
      const target = draft;
      const rows = orderChangeRows(saved, target);
      if (rows.length === 0) {
        saved = target;
        status = status === 'idle' ? 'idle' : 'saved';
        publish();
        return true;
      }
      status = 'saving';
      error = null;
      publish();
      try {
        await write(rows);
      } catch (caught) {
        status = 'failed';
        error = caught;
        publish();
        return false;
      }
      saved = target;
    }
  }

  function flush(): Promise<boolean> {
    if (status === 'failed') return Promise.resolve(false);
    if (running !== null) return running;
    running = loop().finally(() => {
      running = null;
    });
    return running;
  }

  return {
    get draft() {
      return draft;
    },
    get lastSaved() {
      return saved;
    },
    state,
    edit(next) {
      if (next === draft) return;
      draft = next;
      publish();
      void flush();
    },
    flush,
    async retry() {
      if (running !== null) return running;
      status = 'idle';
      error = null;
      return flush();
    },
  };
}
