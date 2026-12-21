import type { PleatType, ProductVariant } from '../domain/catalog';
import { archivePleatTypeAt, archiveProductVariantAt, archiveContractClauseAt } from '../domain/catalogSettingsWrite';
import type { ContractClause } from '../domain/contractClause';
import { contractClauseWriteEntries, pleatTypeWriteEntries, variantWriteEntries } from './catalogSettingsWrite';
import { buildPushPayloadFromRows, type LocalRowEntry } from './pushPayload';

const LATER = '2026-12-21T10:00:00.000Z';

function tablesOf(entries: LocalRowEntry[]) {
  const built = buildPushPayloadFromRows(entries);
  if (!built.ok) throw new Error(built.detail);
  return built.payload.tables;
}

const pleat: PleatType = { id: 'p1', sortIndex: 1, name: 'Kırışık', ratio: 2.5, archivedAt: null };
const variant: ProductVariant = { id: 'v1', productType: 'jaluzi', sortIndex: 0, name: 'Ahşap', unit: 'mt', unitPrice: 120, optionKey: null, archivedAt: null };
const clause: ContractClause = { id: 'c1', sortIndex: 0, text: 'Madde', archivedAt: null };

describe('ayar kaydı satırları', () => {
  it('yeni pile türü pleat_types tam satırı üretir', () => {
    expect(tablesOf(pleatTypeWriteEntries(pleat)).pleat_types).toMatchObject([
      { id: 'p1', sort_index: 1, name: 'Kırışık', ratio: 2.5, archived_at: null },
    ]);
  });

  it('yeni tür product_variants + variant_prices (tutar ayrı tabloda)', () => {
    const tables = tablesOf(variantWriteEntries(variant));
    expect(tables.product_variants).toMatchObject([
      { id: 'v1', product_type: 'jaluzi', sort_index: 0, name: 'Ahşap', unit: 'mt', option_key: null, archived_at: null },
    ]);
    expect(tables.variant_prices).toMatchObject([{ id: 'v1', unit_price: 120 }]);
  });

  it('tutar düzenlemesi yalnız variant_prices yazar; tutarı boşaltmak null yazar', () => {
    const tables = tablesOf(variantWriteEntries({ ...variant, unitPrice: null }, variant));
    expect(tables.product_variants).toBeUndefined();
    expect(tables.variant_prices).toEqual([{ id: 'v1', unit_price: null }]);
  });

  it('yeni sözleşme maddesi contract_clauses tam satırı üretir', () => {
    expect(tablesOf(contractClauseWriteEntries(clause)).contract_clauses).toMatchObject([
      { id: 'c1', sort_index: 0, text: 'Madde', archived_at: null },
    ]);
  });

  it('kaldırma yalnız archived_at yazar, deleted yazmaz', () => {
    const pleatTables = tablesOf(pleatTypeWriteEntries(archivePleatTypeAt(pleat, LATER), pleat));
    expect(pleatTables.pleat_types).toEqual([{ id: 'p1', archived_at: LATER }]);

    const variantTables = tablesOf(variantWriteEntries(archiveProductVariantAt(variant, LATER), variant));
    expect(variantTables.product_variants).toEqual([{ id: 'v1', archived_at: LATER }]);
    expect(variantTables.variant_prices).toBeUndefined();

    const clauseTables = tablesOf(contractClauseWriteEntries(archiveContractClauseAt(clause, LATER), clause));
    expect(clauseTables.contract_clauses).toEqual([{ id: 'c1', archived_at: LATER }]);

    expect(JSON.stringify([pleatTables, variantTables, clauseTables])).not.toContain('deleted');
  });
});
