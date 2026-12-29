const { withAndroidColors, withAndroidStyles, AndroidConfig } = require('@expo/config-plugins');

/**
 * Açılış ekranı, telefonun koyu modunda da bozulmaz. `expo-splash-screen` zemin rengini logonun arkasına kare olarak
 * basar; bazı telefonlar (Xiaomi) koyu modda yalnız ekran zeminini çevirdiği için o kare görünür. Bu yüzden Android'de
 * renk oraya verilmez (logo saydam kalır), zemini bu eklenti yazar. `forceDarkAllowed=false` Android'in kendi zorla
 * koyulaştırması içindir; Xiaomi (Android 13) açılış zeminini buna rağmen karartır, logo o zeminde yuvarlak durur.
 */
const SPLASH_COLOR = 'splashscreen_background';
const FORCE_DARK = 'android:forceDarkAllowed';
const THEMES = ['AppTheme', 'Theme.App.SplashScreen'];

/** Saf dönüşüm: iki kez uygulanırsa ikinci seferde değişmez; tema yoksa derleme durur. */
function applyNoForceDark(styles) {
  const all = styles.resources.style ?? [];
  for (const name of THEMES) {
    if (!all.some((style) => style.$.name === name)) throw new Error(`withSplashTheme: ${name} bulunamadı`);
  }
  const style = all.map((entry) => {
    if (!THEMES.includes(entry.$.name)) return entry;
    const item = (entry.item ?? []).filter((line) => line.$.name !== FORCE_DARK);
    return { ...entry, item: [...item, { $: { name: FORCE_DARK, 'tools:targetApi': '29' }, _: 'false' }] };
  });
  return {
    ...styles,
    resources: { ...styles.resources, $: { ...styles.resources.$, 'xmlns:tools': 'http://schemas.android.com/tools' }, style },
  };
}

function withSplashTheme(config, { backgroundColor }) {
  const withColor = withAndroidColors(config, (cfg) => {
    cfg.modResults = AndroidConfig.Colors.assignColorValue(cfg.modResults, { name: SPLASH_COLOR, value: backgroundColor });
    return cfg;
  });
  return withAndroidStyles(withColor, (cfg) => {
    cfg.modResults = applyNoForceDark(cfg.modResults);
    return cfg;
  });
}

module.exports = withSplashTheme;
module.exports.applyNoForceDark = applyNoForceDark;
