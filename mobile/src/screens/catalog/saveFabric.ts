import { DUPLICATE_FABRIC_ERROR, findDuplicateFabric, type buildFabricInput } from '@shared/domain/catalog';
import { resolveBrandChoice } from '@shared/domain/brandWrite';
import { normalizeOptionalText } from '@shared/lib/text';
import { MESSAGES } from '../../lib/messages';
import { withCatalogMessage } from '../../store/actionMessages';
import { useCatalogStore } from '../../store/catalogStore';

type FabricInput = Extract<ReturnType<typeof buildFabricInput>, { ok: true }>['input'];

export type SaveFabricResult = { ok: true; id: string } | { ok: false; error: string | null };

/**
 * Katalog kaydını yazar (form kutusu ve ilk kurulum aynı yolu kullanır): aynı kayıt varsa hata döner, yeni marka
 * kayıt anında açılır, mevcut marka seçildiyse kayıt ona bağlanır. `editingId` verilirse günceller.
 */
export function saveFabric(input: FabricInput, editingId?: string): SaveFabricResult {
  const state = useCatalogStore.getState();
  const choice = resolveBrandChoice(state.brands, input.brand, null);
  if (choice === null) return { ok: false, error: null };
  const brand = choice.kind === 'existing' ? choice.brand.name : choice.name;
  const duplicate = findDuplicateFabric(
    state.fabrics,
    { category: input.category, brand, model: input.model, color: normalizeOptionalText(input.color), unit: input.unit },
    editingId
  );
  if (duplicate !== undefined) return { ok: false, error: DUPLICATE_FABRIC_ERROR };
  const brandId = choice.kind === 'existing' ? choice.brand.id : state.addBrand(choice.name);
  if (brandId === null) return { ok: false, error: null };
  const record = { ...input, brand, brandId };
  if (editingId !== undefined) {
    const saved = withCatalogMessage('fabrics', MESSAGES.productSaved, () => useCatalogStore.getState().updateFabric(editingId, record));
    return saved ? { ok: true, id: editingId } : { ok: false, error: null };
  }
  const id = withCatalogMessage('fabrics', MESSAGES.productAdded, () => useCatalogStore.getState().addFabric(record));
  return id === null ? { ok: false, error: null } : { ok: true, id };
}
