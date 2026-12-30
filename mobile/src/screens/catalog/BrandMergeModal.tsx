import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { MESSAGES } from '../../lib/messages';
import { withCatalogMessage } from '../../store/actionMessages';
import { FormModal } from '../../components/shared/FormModal';
import { AppText } from '../../components/ui/AppText';
import { brandFabricCount, suspectBrandGroups, type Brand } from '@shared/domain/brand';
import { mergeBrandsPlan } from '@shared/domain/brandWrite';
import { compareTurkish } from '@shared/lib/text';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';

interface BrandMergeModalProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Markaları Birleştir (Teslim Revize BC §4, yalnız yönetici). Üstte şüpheli gruplar (dokununca seçilir), altta bütün
 * markalar elle seçilebilir. İki ya da daha çok marka seçilince hangi adın kalacağı sorulur ve ÖNİZLEME gösterilir:
 * kaç kaydın taşınacağı ve ikiz düşen (yenisi arşive giden) kayıtlar. "Birleştir"e basılana kadar hiçbir şey yazılmaz.
 */
export function BrandMergeModal({ visible, onClose }: BrandMergeModalProps) {
  const brands = useCatalogStore((state) => state.brands);
  const fabrics = useCatalogStore((state) => state.fabrics);
  const mergeBrands = useCatalogStore((state) => state.mergeBrands);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [keepId, setKeepId] = useState<string | null>(null);

  const groups = suspectBrandGroups(brands);
  const sorted = [...brands].sort((a, b) => compareTurkish(a.name, b.name));
  const chosen = sorted.filter((brand) => selected.includes(brand.id));
  const effectiveKeep = chosen.find((brand) => brand.id === keepId) ?? defaultKeep(chosen, fabrics);
  const plan =
    effectiveKeep === undefined || chosen.length < 2
      ? null
      : mergeBrandsPlan(brands, fabrics, effectiveKeep.id, chosen.filter((brand) => brand.id !== effectiveKeep.id).map((brand) => brand.id), new Date().toISOString());

  function reset() {
    setSelected([]);
    setKeepId(null);
  }

  function close() {
    reset();
    onClose();
  }

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]));
    setKeepId(null);
  }

  function pickGroup(group: Brand[]) {
    setSelected(group.map((brand) => brand.id));
    setKeepId(null);
  }

  function handleMerge() {
    if (plan === null) return;
    if (withCatalogMessage('brands', MESSAGES.brandsMerged, () => mergeBrands(plan.keep.id, plan.removedBrandIds)) === null) return;
    close();
  }

  return (
    <FormModal visible={visible} title="Markaları Birleştir" onClose={close} onSave={handleMerge} canSave={plan !== null} saveLabel="Birleştir">
      <View className="gap-2">
        <AppText variant="label">Benzer markalar</AppText>
        {groups.length === 0 ? (
          <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
            Benzer marka bulunamadı.
          </AppText>
        ) : (
          groups.map((group) => (
            <Pressable
              key={group[0].id}
              onPress={() => pickGroup(group)}
              accessibilityLabel={group.map((brand) => brand.name).join(' ve ')}
              className="justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-4"
              style={{ minHeight: TOUCH.rowMin }}
            >
              <AppText variant="body" className="font-sans-semibold text-[16px] text-text">
                {group.map((brand) => `${brand.name} (${brandFabricCount(fabrics, brand)})`).join(' · ')}
              </AppText>
            </Pressable>
          ))
        )}
      </View>

      <View className="gap-2">
        <AppText variant="label">Elle seç (en az iki marka)</AppText>
        <View className="flex-row flex-wrap gap-2">
          {sorted.map((brand) => {
            const on = selected.includes(brand.id);
            return (
              <Pressable
                key={brand.id}
                onPress={() => toggle(brand.id)}
                accessibilityLabel={brand.name}
                accessibilityState={{ selected: on }}
                className={on ? 'items-center justify-center rounded-full border-[1.5px] border-primary bg-primary px-4' : 'items-center justify-center rounded-full border-[1.5px] border-line-strong bg-white px-4'}
                style={{ minHeight: TOUCH.rowMin }}
              >
                <AppText variant="body" className={on ? 'font-sans-bold text-[15px] text-white' : 'font-sans-bold text-[15px] text-text-secondary'}>
                  {brand.name} ({brandFabricCount(fabrics, brand)})
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {chosen.length >= 2 && effectiveKeep !== undefined && (
        <View className="gap-2">
          <AppText variant="label">Kalacak ad</AppText>
          {chosen.map((brand) => {
            const on = brand.id === effectiveKeep.id;
            return (
              <Pressable
                key={brand.id}
                onPress={() => setKeepId(brand.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`Kalacak ad: ${brand.name}`}
                className={on ? 'justify-center rounded-xl border-[1.5px] border-primary bg-white px-4' : 'justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-4'}
                style={{ minHeight: TOUCH.rowMin }}
              >
                <AppText variant="body" className={on ? 'font-sans-bold text-[16px] text-primary' : 'font-sans-semibold text-[16px] text-text'}>
                  {on ? '● ' : '○ '}
                  {brand.name}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      )}

      {plan !== null && (
        <View className="gap-1.5">
          <AppText variant="body" className="font-sans-bold text-[16px] text-text">
            {plan.moveCount} kayıt '{plan.keep.name}' markasına taşınacak.
          </AppText>
          {plan.twins.length > 0 && (
            <>
              <AppText variant="body" className="font-sans-semibold text-[14.5px] text-danger-fg">
                Bu kayıtlar aynı olacak; yeni olanı arşive kaldırılacak:
              </AppText>
              {plan.twins.map((twin) => (
                <AppText key={twin.label} variant="body" className="font-sans-semibold text-[14.5px] text-danger-fg">
                  {twin.label} ({twin.count} kayıt)
                </AppText>
              ))}
            </>
          )}
        </View>
      )}
    </FormModal>
  );
}

/** Varsayılan kalan marka: en çok kaydı olan, eşitlikte en eski; adı elle değiştirilebilir (radyo). */
function defaultKeep(chosen: readonly Brand[], fabrics: Parameters<typeof brandFabricCount>[0]): Brand | undefined {
  return [...chosen].sort((a, b) => brandFabricCount(fabrics, b) - brandFabricCount(fabrics, a) || (a.createdAt < b.createdAt ? -1 : 1))[0];
}
