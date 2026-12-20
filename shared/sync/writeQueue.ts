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
  /**
   * El modu (Web D7a): `target` ile `lastSaved` arasındaki farkı TEK yazmada gönderir (varsayılan hedef: tüm taslak).
   * Başarıda `lastSaved = target`, taslak değişmez (hedef taslaktan eskiyse kalan fark kirli kalır). Hata: durum `failed`,
   * taslak korunur. Yazmalar sıraya girer.
   */
  save(target?: Order): Promise<boolean>;
  /**
   * El modu: oda listesi gibi "hemen kaydedilen" işler. `change` önce `lastSaved`'a uygulanıp yalnız o fark yazılır;
   * başarıda aynı değişiklik taslağa da uygulanır (taslaktaki kaydedilmemiş düzenlemeler korunur). Hata: hiçbir şey değişmez.
   */
  commit(change: (order: Order) => Order): Promise<boolean>;
  /** Yazmadan hem `lastSaved`'ı hem taslağı verilenlerle değiştirir (sunucudan taze veri alındığında). */
  reset(nextSaved: Order, nextDraft?: Order): void;
}

export interface WriteQueueOptions {
  /**
   * `false` (el modu): `edit` yalnız taslağı değiştirir, yazmayı `save`/`commit`/`flush` başlatır.
   * Varsayılan `true`: her düzenleme kendiliğinden yazılır (D4a).
   */
  autoWrite?: boolean;
}

export function createWriteQueue(
  initial: Order,
  write: (rows: LocalRowEntry[]) => Promise<void>,
  onChange: (state: WriteQueueState) => void = () => undefined,
  options: WriteQueueOptions = {}
): WriteQueue {
  const autoWrite = options.autoWrite !== false;
  let saved = initial;
  let draft = initial;
  let status: WriteStatus = 'idle';
  let error: unknown = null;
  let running: Promise<boolean> | null = null;
  let manualChain: Promise<unknown> = Promise.resolve();

  const isDirty = () => draft !== saved && orderChangeRows(saved, draft).length > 0;
  const state = (): WriteQueueState => ({
    status,
    dirty: autoWrite && (status === 'saving' || status === 'failed') ? true : isDirty(),
    error,
  });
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

  /** El modu: tek yazma; `after` yazma başarılıysa `saved`/`draft`'ı günceller. */
  function writeManual(compute: () => { to: Order; after: (written: Order) => void }): Promise<boolean> {
    const run = async (): Promise<boolean> => {
      const { to, after } = compute();
      const rows = orderChangeRows(saved, to);
      if (rows.length > 0) {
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
      }
      after(to);
      status = rows.length > 0 ? 'saved' : status === 'idle' ? 'idle' : 'saved';
      error = null;
      publish();
      return true;
    };
    const result = manualChain.then(run, run);
    manualChain = result;
    return result;
  }

  function flush(): Promise<boolean> {
    if (!autoWrite) return writeManual(() => ({ to: draft, after: (written) => void (saved = written) }));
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
      if (autoWrite) void flush();
    },
    flush,
    save(target) {
      return writeManual(() => ({ to: target ?? draft, after: (written) => void (saved = written) }));
    },
    commit(change) {
      return writeManual(() => ({
        to: change(saved),
        after: (written) => {
          saved = written;
          draft = change(draft);
        },
      }));
    },
    reset(nextSaved, nextDraft = nextSaved) {
      saved = nextSaved;
      draft = nextDraft;
      status = 'idle';
      error = null;
      publish();
    },
    async retry() {
      if (!autoWrite) {
        status = 'idle';
        error = null;
        return flush();
      }
      if (running !== null) return running;
      status = 'idle';
      error = null;
      return flush();
    },
  };
}
