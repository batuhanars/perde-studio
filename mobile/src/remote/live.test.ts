import { subscribeCompanyLive, resetLiveForTests } from './live';

// Tablet Canlı B2 §2.1: firmanın özel Realtime kanalı (panel `realLive.subscribe` ile aynı davranış).

type Handler = (message: { payload: unknown }) => void;
type AuthHandler = (event: string, session: { access_token: string } | null) => void;

let mockBroadcast: Handler | null = null;
let mockStatus: ((status: string) => void) | null = null;
let mockAuth: AuthHandler | null = null;
const mockAuthUnsubscribe = jest.fn();
const mockSetAuth = jest.fn().mockResolvedValue(undefined);
let mockRemoved: () => void = () => {};
const mockRemoveChannel = jest.fn(
  () =>
    new Promise<string>((resolve) => {
      mockRemoved = () => resolve('ok');
    }),
);
const mockChannel: { on: jest.Mock; subscribe: jest.Mock } = {
  on: jest.fn((_type: string, _filter: unknown, handler: Handler): unknown => {
    mockBroadcast = handler;
    return mockChannel;
  }),
  subscribe: jest.fn((callback: (status: string) => void): unknown => {
    mockStatus = callback;
    return mockChannel;
  }),
};
const mockCreateChannel = jest.fn((_topic: string, _options: unknown) => mockChannel);

jest.mock('./client', () => ({
  getClient: () => ({
    channel: (topic: string, options: unknown) => mockCreateChannel(topic, options),
    removeChannel: () => mockRemoveChannel(),
    realtime: { setAuth: (token?: string) => mockSetAuth(token) },
    auth: {
      onAuthStateChange: (handler: AuthHandler) => {
        mockAuth = handler;
        return { data: { subscription: { unsubscribe: mockAuthUnsubscribe } } };
      },
    },
  }),
}));

async function flush(): Promise<void> {
  for (let i = 0; i < 3; i += 1) await new Promise<void>((resolve) => setImmediate(resolve));
}

beforeEach(() => {
  jest.clearAllMocks();
  resetLiveForTests();
  mockBroadcast = null;
  mockStatus = null;
  mockAuth = null;
});

describe('subscribeCompanyLive', () => {
  it('özel kanala belirteç verildikten sonra abone olur, changed sinyalini ayrıştırır, durumu iletir', async () => {
    const onSignal = jest.fn();
    const onStatus = jest.fn();
    subscribeCompanyLive('c1', { onSignal, onStatus });
    await flush();
    expect(mockSetAuth).toHaveBeenCalledWith(undefined);
    expect(mockCreateChannel).toHaveBeenCalledWith('company:c1', { config: { private: true } });
    expect(mockChannel.on).toHaveBeenCalledWith('broadcast', { event: 'changed' }, expect.any(Function));
    mockBroadcast?.({ payload: { kind: 'data', order_ids: ['o1'], client_id: 'x' } });
    mockBroadcast?.({ payload: { kind: 'bozuk' } });
    expect(onSignal).toHaveBeenCalledTimes(1);
    expect(onSignal).toHaveBeenCalledWith({ kind: 'data', orderIds: ['o1'], all: false, clientId: 'x' });
    mockStatus?.('SUBSCRIBED');
    expect(onStatus).toHaveBeenCalledWith('SUBSCRIBED');
  });

  it('belirteç yenilenince kanala yeniden verilir; diğer oturum olayları vermez', async () => {
    subscribeCompanyLive('c1', { onSignal: jest.fn(), onStatus: jest.fn() });
    await flush();
    mockSetAuth.mockClear();
    mockAuth?.('SIGNED_IN', { access_token: 'a' });
    expect(mockSetAuth).not.toHaveBeenCalled();
    mockAuth?.('TOKEN_REFRESHED', { access_token: 'yeni' });
    expect(mockSetAuth).toHaveBeenCalledWith('yeni');
  });

  it('bırakınca kanal ve oturum dinleyicisi sökülür; geç gelen durum iletilmez', async () => {
    const onStatus = jest.fn();
    const stop = subscribeCompanyLive('c1', { onSignal: jest.fn(), onStatus });
    await flush();
    stop();
    expect(mockRemoveChannel).toHaveBeenCalledTimes(1);
    expect(mockAuthUnsubscribe).toHaveBeenCalledTimes(1);
    mockStatus?.('CLOSED');
    expect(onStatus).not.toHaveBeenCalled();
  });

  it('kanal kurulmadan bırakılırsa hiç kurulmaz', async () => {
    subscribeCompanyLive('c1', { onSignal: jest.fn(), onStatus: jest.fn() })();
    await flush();
    expect(mockCreateChannel).not.toHaveBeenCalled();
  });

  it('hızlı kapat-aç: eski kanalın sökülmesi bitmeden yenisi kurulmaz (aynı adlı kanal geri verilmesin)', async () => {
    const stop = subscribeCompanyLive('c1', { onSignal: jest.fn(), onStatus: jest.fn() });
    await flush();
    stop();
    subscribeCompanyLive('c1', { onSignal: jest.fn(), onStatus: jest.fn() });
    await flush();
    expect(mockCreateChannel).toHaveBeenCalledTimes(1);
    mockRemoved();
    await flush();
    expect(mockCreateChannel).toHaveBeenCalledTimes(2);
  });
});
