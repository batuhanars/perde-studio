/**
 * Sözleşme maddesi (Sözleşme + İmza contract S-c). Metni perdeci yazar,
 * uygulama hazır madde getirmez. Numara saklanmaz: sıradan türer (1., 2., ...).
 * Düz metin; yer tutucu çözümlemesi yok.
 */
export interface ContractClause {
  id: string;
  sortIndex: number;
  /** Kırpılmış, boş olmayan, çok satırlı olabilir. */
  text: string;
  archivedAt: string | null;
}

/** Arşivlenmemiş maddeler, sıraya göre. Numara bu listedeki konumdan türer. */
export function liveClauses(clauses: readonly ContractClause[]): ContractClause[] {
  return clauses.filter((clause) => clause.archivedAt === null).sort((a, b) => a.sortIndex - b.sortIndex);
}
