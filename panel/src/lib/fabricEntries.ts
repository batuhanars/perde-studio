import { createBrandNamed, resolveBrandChoice } from '@shared/domain/brandWrite'
import { createFabric, editFabric } from '@shared/domain/catalogWrite'
import type { Brand } from '@shared/domain/brand'
import type { Fabric } from '@shared/domain/catalog'
import { newId } from '@shared/lib/id'
import { brandWriteEntries } from '@shared/sync/brandWrite'
import { fabricWriteEntries } from '@shared/sync/catalogWrite'

/** Katalog kaydının yazım satırları: ürün formu ve ilk kurulum aynı yolu kullanır. `null`: marka adı kullanılamıyor. */
export function fabricEntries(
  input: Parameters<typeof createFabric>[0],
  brands: readonly Brand[],
  existing: readonly Fabric[],
  previous?: Fabric,
) {
  const at = new Date().toISOString()
  // Marka kararı: mevcut markaya bağla (ad onunkiyle yazılır) ya da aynı yazımda yeni marka satırı aç (BC §2.5).
  const choice = resolveBrandChoice(brands, input.brand, null)
  if (choice === null) return null
  const created = choice.kind === 'new' ? createBrandNamed(choice.name, brands, at, newId()) : null
  if (created !== null && !created.ok) return null
  const brand = choice.kind === 'existing' ? choice.brand : created?.ok ? created.brand : null
  if (brand === null) return null
  const linked = { ...input, brand: brand.name, brandId: brand.id }
  const outcome = previous
    ? editFabric(previous, linked, existing, at)
    : createFabric(linked, existing, at, newId())
  if (!outcome.ok) return { ok: false as const, reason: outcome.reason }
  const rows = fabricWriteEntries(outcome.fabric, previous)
  return {
    ok: true as const,
    fabric: outcome.fabric,
    entries: created?.ok ? [...brandWriteEntries(created.brand), ...rows] : rows,
  }
}
