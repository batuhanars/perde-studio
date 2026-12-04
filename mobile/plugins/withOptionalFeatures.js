const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Play "uses-feature" uyarisi (Senkron K5-5): bagimliliklarin manifest'e getirdigi ekran yonu ve wifi ozellikleri
 * `required=true` sayilip cihaz uyumlulugunu daraltir. Uygulama manifest'inde uc ozellik acikca `required=false`
 * ilan edilir (ana manifest birlestirmede kutuphaneyi ezer).
 */
const OPTIONAL_FEATURES = [
  'android.hardware.screen.landscape',
  'android.hardware.screen.portrait',
  'android.hardware.wifi',
];

/**
 * Saf donusum: ayristirilmis manifest nesnesi girer, ayni nesne doner. Ozellik zaten varsa cogaltilmaz,
 * yalniz `required` false yapilir. Iki kez uygulanirsa ikinci seferde degismez.
 */
function applyOptionalFeatures(manifest) {
  const root = manifest.manifest;
  const features = root['uses-feature'] ?? [];
  for (const name of OPTIONAL_FEATURES) {
    const existing = features.find((entry) => entry.$ && entry.$['android:name'] === name);
    if (existing) {
      existing.$['android:required'] = 'false';
    } else {
      features.push({ $: { 'android:name': name, 'android:required': 'false' } });
    }
  }
  root['uses-feature'] = features;
  return manifest;
}

function withOptionalFeatures(config) {
  return withAndroidManifest(config, (cfg) => {
    cfg.modResults = applyOptionalFeatures(cfg.modResults);
    return cfg;
  });
}

module.exports = withOptionalFeatures;
module.exports.applyOptionalFeatures = applyOptionalFeatures;
module.exports.OPTIONAL_FEATURES = OPTIONAL_FEATURES;
