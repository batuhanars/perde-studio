const { withAppBuildGradle } = require('@expo/config-plugins');

const MARKER = 'PERDE_UPLOAD_STORE_FILE';

const RELEASE_SIGNING_CONFIG = `        release {
            // Perde Studio: upload anahtari ~/.gradle/gradle.properties'ten okunur (depoda sir yok).
            if (findProperty('PERDE_UPLOAD_STORE_FILE')) {
                storeFile file(findProperty('PERDE_UPLOAD_STORE_FILE'))
                storePassword findProperty('PERDE_UPLOAD_STORE_PASSWORD')
                keyAlias findProperty('PERDE_UPLOAD_KEY_ALIAS')
                keyPassword findProperty('PERDE_UPLOAD_KEY_PASSWORD')
            }
        }
`;

const RELEASE_SIGNING_REF =
  "signingConfig findProperty('PERDE_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug";

/**
 * Saf donusum: gradle metni girer, imzali metin cikar. Iki kez uygulanirsa
 * ikinci seferde degismez. Ozellikler yoksa release debug anahtariyla imzalanir.
 */
function applyReleaseSigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;

  // signingConfigs blogunun sonuna (debug'in hemen ardina) release ekle.
  const withConfig = gradle.replace(
    /(signingConfigs\s*\{\s*debug\s*\{[^}]*\}\n)(\s*\})/,
    (_m, debugPart, close) => `${debugPart}${RELEASE_SIGNING_CONFIG}${close}`,
  );
  if (withConfig === gradle) {
    throw new Error('withReleaseSigning: signingConfigs.debug blogu bulunamadi');
  }

  // buildTypes.release icindeki signingConfig satirini degistir.
  const withRef = withConfig.replace(
    /(buildTypes\s*\{[\s\S]*?\brelease\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
    (_m, head) => `${head}${RELEASE_SIGNING_REF}`,
  );
  if (withRef === withConfig) {
    throw new Error('withReleaseSigning: buildTypes.release signingConfig bulunamadi');
  }
  return withRef;
}

function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = applyReleaseSigning(cfg.modResults.contents);
    return cfg;
  });
}

module.exports = withReleaseSigning;
module.exports.applyReleaseSigning = applyReleaseSigning;
