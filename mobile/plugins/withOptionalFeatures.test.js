const { applyOptionalFeatures, OPTIONAL_FEATURES } = require('./withOptionalFeatures');

const named = (manifest, name) => manifest.manifest['uses-feature'].filter((entry) => entry.$['android:name'] === name);

describe('applyOptionalFeatures', () => {
  it('uc ozelligi required=false olarak ekler (uses-feature hic yokken de)', () => {
    const out = applyOptionalFeatures({ manifest: { application: [{}] } });
    expect(OPTIONAL_FEATURES).toEqual([
      'android.hardware.screen.landscape',
      'android.hardware.screen.portrait',
      'android.hardware.wifi',
    ]);
    for (const name of OPTIONAL_FEATURES) {
      const found = named(out, name);
      expect(found).toHaveLength(1);
      expect(found[0].$['android:required']).toBe('false');
    }
    expect(out.manifest.application).toEqual([{}]);
  });

  it('var olani cogaltmaz, required=false yapar; baska ozelliklere dokunmaz', () => {
    const out = applyOptionalFeatures({
      manifest: {
        'uses-feature': [
          { $: { 'android:name': 'android.hardware.wifi', 'android:required': 'true' } },
          { $: { 'android:name': 'android.hardware.camera', 'android:required': 'true' } },
        ],
      },
    });
    expect(named(out, 'android.hardware.wifi')).toHaveLength(1);
    expect(named(out, 'android.hardware.wifi')[0].$['android:required']).toBe('false');
    expect(named(out, 'android.hardware.camera')[0].$['android:required']).toBe('true');
    expect(out.manifest['uses-feature']).toHaveLength(4);
  });

  it('ikinci uygulamada degismez', () => {
    const once = applyOptionalFeatures({ manifest: {} });
    const snapshot = JSON.stringify(once);
    expect(JSON.stringify(applyOptionalFeatures(once))).toBe(snapshot);
  });
});
