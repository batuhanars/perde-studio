const { applyNoForceDark } = require('./withSplashTheme');

const styles = () => ({
  resources: {
    style: [
      { $: { name: 'AppTheme' }, item: [{ $: { name: 'colorPrimary' }, _: 'x' }] },
      { $: { name: 'Theme.App.SplashScreen' }, item: [] },
      { $: { name: 'Baska' }, item: [] },
    ],
  },
});
const forced = (out, name) =>
  out.resources.style.find((s) => s.$.name === name).item.filter((i) => i.$.name === 'android:forceDarkAllowed');

describe('applyNoForceDark', () => {
  it('iki temada zorla koyulaştırmayı kapatır, diğerlerine dokunmaz', () => {
    const out = applyNoForceDark(styles());
    expect(forced(out, 'AppTheme').map((i) => i._)).toEqual(['false']);
    expect(forced(out, 'Theme.App.SplashScreen').map((i) => i._)).toEqual(['false']);
    expect(forced(out, 'Baska')).toEqual([]);
    expect(out.resources.style[0].item[0]._).toBe('x');
  });

  it('iki kez uygulanınca çoğalmaz', () => {
    const once = applyNoForceDark(styles());
    expect(applyNoForceDark(once)).toEqual(once);
  });

  it('tema yoksa derlemeyi durdurur', () => {
    expect(() => applyNoForceDark({ resources: { style: [] } })).toThrow('AppTheme');
  });
});
