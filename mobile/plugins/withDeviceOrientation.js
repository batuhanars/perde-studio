const { withAndroidManifest, withMainActivity, AndroidConfig } = require('@expo/config-plugins');

/**
 * Açılış yönü cihaza göre: tablet yatay, telefon dik. Manifest tek değer taşıyabildiği için yön boş bırakılır ve
 * `MainActivity` açılır açılmaz kısa kenara bakıp kilitler. Sınır `src/lib/deviceLayout.ts` ile aynı (600 dp).
 */
const ANCHOR = 'super.onCreate(null)';
const MARK = '// perde-studio: cihaza göre yön';
const SNIPPET = `${MARK}
    requestedOrientation = if (resources.configuration.smallestScreenWidthDp < 600) {
      android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
    } else {
      android.content.pm.ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
    }
    ${ANCHOR}`;

/** Saf dönüşüm: iki kez uygulanırsa ikinci seferde değişmez; beklenen satır yoksa derleme durur. */
function applyDeviceOrientation(contents) {
  if (contents.includes(MARK)) return contents;
  if (!contents.includes(ANCHOR)) throw new Error('withDeviceOrientation: MainActivity.onCreate bulunamadı');
  return contents.replace(ANCHOR, SNIPPET);
}

function withDeviceOrientation(config) {
  const withManifest = withAndroidManifest(config, (cfg) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);
    activity.$['android:screenOrientation'] = 'unspecified';
    return cfg;
  });
  return withMainActivity(withManifest, (cfg) => {
    cfg.modResults.contents = applyDeviceOrientation(cfg.modResults.contents);
    return cfg;
  });
}

module.exports = withDeviceOrientation;
module.exports.applyDeviceOrientation = applyDeviceOrientation;
