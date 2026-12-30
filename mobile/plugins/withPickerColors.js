const { withAndroidStyles } = require('@expo/config-plugins');

/**
 * Android'in tarih ve saat penceresi rengini temadaki `colorAccent`ten alır; verilmezse sistemin yeşil-mavisi çıkar.
 * Uygulama hep açık temada çalıştığı için tek renk yeter.
 */
const THEME = 'AppTheme';
const ACCENT = 'colorAccent';

/** Saf dönüşüm: iki kez uygulanırsa ikinci seferde değişmez; tema yoksa derleme durur. */
function applyAccent(styles, color) {
  const all = styles.resources.style ?? [];
  if (!all.some((style) => style.$.name === THEME)) throw new Error(`withPickerColors: ${THEME} bulunamadı`);
  const style = all.map((entry) => {
    if (entry.$.name !== THEME) return entry;
    const item = (entry.item ?? []).filter((line) => line.$.name !== ACCENT);
    return { ...entry, item: [...item, { $: { name: ACCENT }, _: color }] };
  });
  return { ...styles, resources: { ...styles.resources, style } };
}

function withPickerColors(config, { accentColor }) {
  return withAndroidStyles(config, (cfg) => {
    cfg.modResults = applyAccent(cfg.modResults, accentColor);
    return cfg;
  });
}

module.exports = withPickerColors;
module.exports.applyAccent = applyAccent;
