import { addUpdateStatusListener, checkForUpdate, completeUpdate, startUpdate } from './index';

// Senkron K5-3: native modül yokken (jest, Play dışı kurulum) her çağrı "güncelleme yok" döner.
describe('in-app-update modül yokken', () => {
  it('hepsi sessiz', async () => {
    expect(await checkForUpdate()).toBeNull();
    expect(await startUpdate()).toBe(false);
    await expect(completeUpdate()).resolves.toBeUndefined();
    expect(() => addUpdateStatusListener(() => {}).remove()).not.toThrow();
  });
});
