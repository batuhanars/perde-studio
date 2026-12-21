import { settingsToRow } from '../persistence/rows';
import { SHOP_SETTINGS_ID } from '../domain/catalog';
import type { ShopSettings } from '../domain/catalog';
import type { LocalRowEntry } from './pushPayload';

/**
 * Firma ayarını yazılacak satır girdisine çevirir (Web D10a): tek `company_settings` girdisi. `previous` verilirse
 * `before` konur, buluta yalnız değişen sütunlar gider; böylece tabletin başka ayarları (miktar kuralları vb.) ezilmez.
 */
export function settingsWriteEntries(settings: ShopSettings, previous?: ShopSettings): LocalRowEntry[] {
  return [
    {
      table: 'shop_settings',
      id: SHOP_SETTINGS_ID,
      row: settingsToRow(settings),
      before: previous ? settingsToRow(previous) : undefined,
    },
  ];
}
