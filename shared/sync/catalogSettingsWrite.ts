import { contractClauseToRow, pleatTypeToRow, productVariantToRow, variantPriceToRow } from '../persistence/rows';
import type { PleatType, ProductVariant } from '../domain/catalog';
import type { ContractClause } from '../domain/contractClause';
import type { LocalRowEntry } from './pushPayload';

/**
 * Ayar kayıtlarını yazılacak satır girdilerine çevirir (Web D10b, `fabricWriteEntries` deseni). `previous` verilirse
 * düzenlemedir: her satıra `before` konur, buluta yalnız değişen sütunlar gider. Kaldırma da sıradan bir güncellemedir
 * (`archived_at` dolar); ayar kayıtlarında silme yoktur, `deleted` hiç yazılmaz.
 */
export function pleatTypeWriteEntries(pleat: PleatType, previous?: PleatType): LocalRowEntry[] {
  return [{ table: 'pleat_types', id: pleat.id, row: pleatTypeToRow(pleat), before: previous ? pleatTypeToRow(previous) : undefined }];
}

/** Tür: `product_variants` + `variant_prices` (tutar ayrı tabloda, kumaştaki `fabric_prices` gibi). */
export function variantWriteEntries(variant: ProductVariant, previous?: ProductVariant): LocalRowEntry[] {
  return [
    { table: 'product_variants', id: variant.id, row: productVariantToRow(variant), before: previous ? productVariantToRow(previous) : undefined },
    { table: 'variant_prices', id: variant.id, row: variantPriceToRow(variant), before: previous ? variantPriceToRow(previous) : undefined },
  ];
}

export function contractClauseWriteEntries(clause: ContractClause, previous?: ContractClause): LocalRowEntry[] {
  return [{ table: 'contract_clauses', id: clause.id, row: contractClauseToRow(clause), before: previous ? contractClauseToRow(previous) : undefined }];
}
