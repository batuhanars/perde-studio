const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// Kökteki ortak kod (`shared/`, Web S1): Metro izlesin ve paketlesin. `@shared/*` takma adı
// tsconfig `paths`'ten çözülür (Expo SDK 54 varsayılanı).
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, '../shared')];

module.exports = withNativeWind(config, { input: './global.css' });
