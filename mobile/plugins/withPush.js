const fs = require('fs');
const path = require('path');
const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Telefon bildirimi (FCM, contract ANDROID_TELEFON §6g). `google-services.json` depoya girmez: varsa derlemeye
 * eklenir, yoksa derleme aynen çalışır ve bildirim kapalı kalır. FCM kendiliğinden kayıt açmaz; kaydı yalnız
 * uygulama, telefon düzeninde ve kullanıcı açınca alır.
 */
const AUTO_INIT = 'firebase_messaging_auto_init_enabled';
const SERVICES_FILE = './google-services.json';

function applyPushManifest(manifest) {
  const application = manifest.manifest.application[0];
  const others = (application['meta-data'] ?? []).filter((entry) => entry.$['android:name'] !== AUTO_INIT);
  application['meta-data'] = [...others, { $: { 'android:name': AUTO_INIT, 'android:value': 'false' } }];
  return manifest;
}

function withGoogleServices(config, exists) {
  if (!exists()) return config;
  return { ...config, android: { ...config.android, googleServicesFile: SERVICES_FILE } };
}

function withPush(config) {
  const root = config._internal?.projectRoot ?? path.join(__dirname, '..');
  const next = withGoogleServices(config, () => fs.existsSync(path.join(root, SERVICES_FILE)));
  return withAndroidManifest(next, (cfg) => {
    cfg.modResults = applyPushManifest(cfg.modResults);
    return cfg;
  });
}

module.exports = withPush;
module.exports.applyPushManifest = applyPushManifest;
module.exports.withGoogleServices = withGoogleServices;
