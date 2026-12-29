const { applyDeviceOrientation } = require('./withDeviceOrientation');

const SOURCE = `override fun onCreate(savedInstanceState: Bundle?) {
    setTheme(R.style.AppTheme);
    super.onCreate(null)
  }`;

describe('applyDeviceOrientation', () => {
  it('yönü super.onCreate öncesinde verir; ikinci uygulama değiştirmez', () => {
    const out = applyDeviceOrientation(SOURCE);
    expect(out.indexOf('requestedOrientation')).toBeGreaterThan(-1);
    expect(out.indexOf('requestedOrientation')).toBeLessThan(out.indexOf('super.onCreate(null)'));
    expect(applyDeviceOrientation(out)).toBe(out);
  });

  it('beklenen satır yoksa sessiz geçmez', () => {
    expect(() => applyDeviceOrientation('class MainActivity')).toThrow('MainActivity.onCreate bulunamadı');
  });
});
