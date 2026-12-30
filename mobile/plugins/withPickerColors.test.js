const { applyAccent } = require('./withPickerColors');

const styles = () => ({
  resources: { style: [{ $: { name: 'AppTheme' }, item: [{ $: { name: 'colorPrimary' }, _: 'x' }] }, { $: { name: 'Baska' }, item: [] }] },
});

describe('applyAccent', () => {
  it('rengi yalnız uygulama temasına yazar', () => {
    const [app, other] = applyAccent(styles(), '#16304E').resources.style;
    expect(app.item.map((i) => [i.$.name, i._])).toEqual([['colorPrimary', 'x'], ['colorAccent', '#16304E']]);
    expect(other.item).toEqual([]);
  });

  it('iki kez uygulanınca çoğalmaz', () => {
    const once = applyAccent(styles(), '#16304E');
    expect(applyAccent(once, '#16304E')).toEqual(once);
  });

  it('tema yoksa derlemeyi durdurur', () => {
    expect(() => applyAccent({ resources: { style: [] } }, '#16304E')).toThrow('AppTheme');
  });
});
