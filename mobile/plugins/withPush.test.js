const { applyPushManifest, withGoogleServices } = require('./withPush');

const manifest = () => ({ manifest: { application: [{ $: { 'android:name': '.MainApplication' } }] } });
const entries = (result) => result.manifest.application[0]['meta-data'];

it('FCM kendiliğinden kayıt açmaz; iki kez uygulanınca çoğalmaz', () => {
  const out = applyPushManifest(applyPushManifest(manifest()));
  expect(entries(out)).toEqual([{ $: { 'android:name': 'firebase_messaging_auto_init_enabled', 'android:value': 'false' } }]);
});

it('google-services.json yoksa yapılandırma değişmez', () => {
  const config = { android: { package: 'x' } };
  expect(withGoogleServices(config, () => false)).toEqual({ android: { package: 'x' } });
});

it('dosya varsa Expo derlemeye ekler', () => {
  const config = { android: { package: 'x' } };
  expect(withGoogleServices(config, () => true)).toEqual({ android: { package: 'x', googleServicesFile: './google-services.json' } });
  expect(config.android.googleServicesFile).toBeUndefined();
});
