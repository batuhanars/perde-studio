import {
  createResubscribeGate,
  createSignalBatcher,
  LIVE_BATCH_WINDOW_MS,
  parseLiveSignal,
  type LiveBatch,
  type LiveSignal,
} from './liveSignal';

const OWN = 'own-client';
const sig = (over: Partial<LiveSignal> = {}): LiveSignal => ({
  kind: 'data',
  orderIds: [],
  all: false,
  clientId: 'tablet-client',
  ...over,
});

describe('parseLiveSignal', () => {
  it('geçerli yükü okur', () => {
    expect(parseLiveSignal({ kind: 'data', order_ids: ['a', 'b'], client_id: 'c' })).toEqual({
      kind: 'data',
      orderIds: ['a', 'b'],
      all: false,
      clientId: 'c',
    });
  });

  it('all ve boş client_id (null)', () => {
    expect(parseLiveSignal({ kind: 'hold', order_ids: [], all: true, client_id: null })).toEqual({
      kind: 'hold',
      orderIds: [],
      all: true,
      clientId: null,
    });
  });

  it('bozuk ya da bilinmeyen biçim null', () => {
    expect(parseLiveSignal(null)).toBeNull();
    expect(parseLiveSignal('x')).toBeNull();
    expect(parseLiveSignal({ kind: 'other' })).toBeNull();
    expect(parseLiveSignal({ order_ids: [] })).toBeNull();
  });

  it('notice türünü okur', () => {
    expect(parseLiveSignal({ kind: 'notice', order_ids: [], client_id: null })?.kind).toBe('notice');
  });

  it('order_ids içindeki string olmayanları atar', () => {
    expect(parseLiveSignal({ kind: 'data', order_ids: ['a', 3, '', null] })?.orderIds).toEqual(['a']);
  });
});

describe('createSignalBatcher', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function setup() {
    const flushed: LiveBatch[] = [];
    const received: LiveSignal[] = [];
    const batcher = createSignalBatcher({
      ownClientId: () => OWN,
      onFlush: (batch) => flushed.push(batch),
      onReceive: (signal) => received.push(signal),
    });
    return { batcher, flushed, received };
  }

  it('kendi client_id sinyalini yok sayar', () => {
    const { batcher, flushed, received } = setup();
    batcher.push(sig({ clientId: OWN, orderIds: ['o1'] }));
    jest.advanceTimersByTime(LIVE_BATCH_WINDOW_MS * 2);
    expect(flushed).toEqual([]);
    expect(received).toEqual([]);
  });

  it('client_id null sinyali yok sayılmaz', () => {
    const { batcher, flushed } = setup();
    batcher.push(sig({ clientId: null, orderIds: ['o1'] }));
    jest.advanceTimersByTime(LIVE_BATCH_WINDOW_MS);
    expect(flushed).toHaveLength(1);
  });

  it('1 sn içindeki art arda sinyaller tek çekmeye iner', () => {
    const { batcher, flushed } = setup();
    batcher.push(sig({ orderIds: ['o1'] }));
    jest.advanceTimersByTime(400);
    batcher.push(sig({ orderIds: ['o2', 'o1'] }));
    jest.advanceTimersByTime(400);
    batcher.push(sig({ orderIds: ['o3'] }));
    expect(flushed).toEqual([]);
    jest.advanceTimersByTime(LIVE_BATCH_WINDOW_MS);
    expect(flushed).toEqual([{ refetchData: true, holdAll: false, holdOrderIds: ['o1', 'o2', 'o3'], refetchNotices: false }]);
  });

  it('pencere kapandıktan sonraki sinyal yeni bir çekme açar', () => {
    const { batcher, flushed } = setup();
    batcher.push(sig({ orderIds: ['o1'] }));
    jest.advanceTimersByTime(LIVE_BATCH_WINDOW_MS);
    batcher.push(sig({ orderIds: ['o2'] }));
    jest.advanceTimersByTime(LIVE_BATCH_WINDOW_MS);
    expect(flushed).toHaveLength(2);
  });

  it('hold sinyali yalnız tutuş durumunu yeniler, veriyi çekmez', () => {
    const { batcher, flushed } = setup();
    batcher.push(sig({ kind: 'hold', orderIds: ['o1'] }));
    jest.advanceTimersByTime(LIVE_BATCH_WINDOW_MS);
    expect(flushed).toEqual([{ refetchData: false, holdAll: false, holdOrderIds: ['o1'], refetchNotices: false }]);
  });

  it('notice sinyali yalnız bildirimleri yeniler, veriyi ve tutuşu çekmez', () => {
    const { batcher, flushed } = setup();
    batcher.push(sig({ kind: 'notice', clientId: null }));
    jest.advanceTimersByTime(LIVE_BATCH_WINDOW_MS);
    expect(flushed).toEqual([{ refetchData: false, holdAll: false, holdOrderIds: [], refetchNotices: true }]);
  });

  it('notice bir sonraki pencereye taşınmaz', () => {
    const { batcher, flushed } = setup();
    batcher.push(sig({ kind: 'notice' }));
    jest.advanceTimersByTime(LIVE_BATCH_WINDOW_MS);
    batcher.push(sig({ orderIds: ['o1'] }));
    jest.advanceTimersByTime(LIVE_BATCH_WINDOW_MS);
    expect(flushed[1].refetchNotices).toBe(false);
  });

  it('all sinyali veriyi ve bütün tutuşları yeniler', () => {
    const { batcher, flushed } = setup();
    batcher.push(sig({ kind: 'hold', all: true }));
    jest.advanceTimersByTime(LIVE_BATCH_WINDOW_MS);
    expect(flushed).toEqual([{ refetchData: true, holdAll: true, holdOrderIds: [], refetchNotices: false }]);
  });

  it('dispose bekleyeni atar', () => {
    const { batcher, flushed } = setup();
    batcher.push(sig({ orderIds: ['o1'] }));
    batcher.dispose();
    jest.advanceTimersByTime(LIVE_BATCH_WINDOW_MS * 2);
    expect(flushed).toEqual([]);
  });
});

describe('createResubscribeGate', () => {
  it('ilk SUBSCRIBED sessiz, sonrakiler bir kez bildirir', () => {
    const onResubscribed = jest.fn();
    const gate = createResubscribeGate(onResubscribed);
    gate('SUBSCRIBED');
    gate('CHANNEL_ERROR');
    gate('TIMED_OUT');
    expect(onResubscribed).not.toHaveBeenCalled();
    gate('SUBSCRIBED');
    expect(onResubscribed).toHaveBeenCalledTimes(1);
    gate('SUBSCRIBED');
    expect(onResubscribed).toHaveBeenCalledTimes(2);
  });
});
