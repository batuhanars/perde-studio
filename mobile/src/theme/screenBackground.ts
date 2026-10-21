/**
 * Ekranların varsayılan zemini (Teslim E4): `tailwind.config.js` `surface` token'ının
 * birebir kopyası (tailwind yapılandırması çalışma zamanında paketlenmez, `skiaColors.ts`
 * ile aynı gerekçe; eşitliği testte korunur). Kök ve kabuk `Stack`'leri `contentStyle`
 * ile bunu verir; expo-router/React Navigation varsayılanı (#F2F2F2) görünmesin.
 * Kendi zeminini veren ekranlar (ölçü, özet, sözleşme, Katalog) değişmez.
 */
export const SCREEN_BACKGROUND = '#F8FAFA';
