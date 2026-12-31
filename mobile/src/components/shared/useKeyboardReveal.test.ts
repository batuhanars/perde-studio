import { usableKeyboardHeight } from './useKeyboardReveal';

const PHONE = { width: 411, height: 914 };

describe('usableKeyboardHeight', () => {
  it('gerçek klavye boyunu olduğu gibi kullanır', () => {
    expect(usableKeyboardHeight(312, PHONE)).toBe(312);
  });

  it('ince şerit bildirilirse pencerenin oranını kullanır', () => {
    expect(usableKeyboardHeight(24, PHONE)).toBe(366);
    expect(usableKeyboardHeight(0, PHONE)).toBe(366);
  });

  it('yatay tablette ekranın yarısını varsayar', () => {
    expect(usableKeyboardHeight(24, { width: 1280, height: 800 })).toBe(400);
    expect(usableKeyboardHeight(368, { width: 1280, height: 800 })).toBe(368);
  });
});
