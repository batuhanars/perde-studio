import { graceStripText, READ_ONLY_STRIP_TEXT, subscriptionStripFor, subscriptionStripText } from './subscriptionStripText';

describe('subscriptionStripText', () => {
  it('0 gün: bugün bitiyor', () => {
    expect(subscriptionStripText(0)).toBe('Aboneliğiniz bugün bitiyor. Sistem yöneticinizle görüşün.');
  });

  it('1 ve 6 gün: gün sonra', () => {
    expect(subscriptionStripText(1)).toBe('Aboneliğiniz 1 gün sonra bitiyor. Sistem yöneticinizle görüşün.');
    expect(subscriptionStripText(6)).toBe('Aboneliğiniz 6 gün sonra bitiyor. Sistem yöneticinizle görüşün.');
  });
});

describe('subscriptionStripFor (W5b)', () => {
  const grace = { kind: 'grace', readOnlyFrom: '2026-12-18' } as const;

  it('grace metni tarihi gg.aa.yyyy yazar, ödeme yönlendirmesi yok', () => {
    expect(graceStripText('2026-12-18')).toBe(
      'Hesabınızın süresi doldu. 18.12.2026 tarihinden sonra yeni kayıt yapılamaz. Sistem yöneticinizle görüşün.',
    );
    expect(graceStripText('2027-01-05')).not.toMatch(/http|www|\.com|\d{10}|ödeme|satın/i);
  });

  it('grace şeridi owner için var, çalışan için yok', () => {
    expect(subscriptionStripFor(grace, 'owner')).toBe(graceStripText('2026-12-18'));
    expect(subscriptionStripFor(grace, 'staff')).toBeNull();
  });

  it('readOnly şeridi herkese', () => {
    expect(subscriptionStripFor({ kind: 'readOnly' }, 'owner')).toBe(READ_ONLY_STRIP_TEXT);
    expect(subscriptionStripFor({ kind: 'readOnly' }, 'staff')).toBe(READ_ONLY_STRIP_TEXT);
    expect(READ_ONLY_STRIP_TEXT).toBe('Hesabınız aktif değil. Kayıtlarınızı görebilir ve PDF alabilirsiniz. Sistem yöneticinizle görüşün.');
  });

  it('warning yalnız owner, open ve locked için şerit yok', () => {
    expect(subscriptionStripFor({ kind: 'warning', daysLeft: 3 }, 'owner')).toBe(subscriptionStripText(3));
    expect(subscriptionStripFor({ kind: 'warning', daysLeft: 3 }, 'staff')).toBeNull();
    expect(subscriptionStripFor({ kind: 'open' }, 'owner')).toBeNull();
    expect(subscriptionStripFor({ kind: 'locked', reason: 'inactive' }, 'owner')).toBeNull();
    expect(subscriptionStripFor(null, null)).toBeNull();
  });
});
