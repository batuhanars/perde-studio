import { usableKeyboardHeight } from './useKeyboardReveal';

describe('usableKeyboardHeight', () => {
  it('gerçek klavye boyunu olduğu gibi kullanır', () => {
    expect(usableKeyboardHeight(312, 914)).toBe(312);
  });

  it('ince şerit bildirilirse pencerenin oranını kullanır', () => {
    expect(usableKeyboardHeight(24, 914)).toBe(366);
    expect(usableKeyboardHeight(0, 914)).toBe(366);
  });
});
