import { subscriptionStripText } from './subscriptionStripText';

describe('subscriptionStripText', () => {
  it('0 gün: bugün bitiyor', () => {
    expect(subscriptionStripText(0)).toBe('Aboneliğiniz bugün bitiyor. Sistem yöneticinizle görüşün.');
  });

  it('1 ve 6 gün: gün sonra', () => {
    expect(subscriptionStripText(1)).toBe('Aboneliğiniz 1 gün sonra bitiyor. Sistem yöneticinizle görüşün.');
    expect(subscriptionStripText(6)).toBe('Aboneliğiniz 6 gün sonra bitiyor. Sistem yöneticinizle görüşün.');
  });
});
