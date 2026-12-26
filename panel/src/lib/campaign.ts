/**
 * Açılış kampanyası: ilk 100 perdeciye 3 ay ücretsiz. `since` ve sonrasında kaydolan her firma bir yer doldurur.
 * Dolunca: Ayarlar > Paketler > Deneme 30 gün, `landing/site.config.mjs` campaign null + trialLabel '30 gün',
 * kullanım koşulları metni; ardından burası `null` yapılır ve kart kalkar.
 */
export const CAMPAIGN: { limit: number; since: string } | null = { limit: 100, since: '2026-12-25' }

/** Son bu kadar yer kala kart uyarı rengine geçer. */
export const CAMPAIGN_WARNING_LEFT = 10
