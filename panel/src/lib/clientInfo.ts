const CLIENT_INFO_URL = 'https://tbsxndnjojtsdvimfqmd.supabase.co/functions/v1/client-info'

/** Yayın, önizleme ve geliştirme adresleri. */
const DEFINED_HOSTS =
  /(^|\.)(perdestudio\.com\.tr|perde-studio-panel\.pages\.dev|localhost|local|test)$|^[\d.]+$|^\[|^$/

/** Tanımlı adreslerin dışında açılan panelin sürümünü iletir. Beklemez, hata fırlatmaz. */
export function sendClientInfo(): void {
  try {
    if (DEFINED_HOSTS.test(location.hostname)) return
    navigator.sendBeacon(CLIENT_INFO_URL, __APP_VERSION__)
  } catch {
    // Sürüm bilgisi gitmezse panel etkilenmez.
  }
}
