import { useState } from 'react';
import { View } from 'react-native';

import { formatPleatRatio, type PleatType, type ProductVariant } from '@shared/domain/catalog';
import type { ProductLayer } from '@shared/domain/types';
import { AppText } from '../../../../components/ui/AppText';
import { ProductVariantFormBox } from '../../../catalog/ProductVariantFormBox';
import { PleatTypeFormBox } from '../../../settings/PleatTypeFormBox';
import { PhoneButton } from '../../PhoneButton';
import { ProductChip } from './ProductChip';
import { ProductSection } from './ProductSection';

interface SectionProps {
  layer: ProductLayer;
  readOnly: boolean;
  open: boolean;
  onToggle: () => void;
  /** Ekleme penceresi açılırken tuş takımı kapanır. */
  onAdd: () => void;
}

/** Jaluzide tür: liste burada da büyür (Ayarlar'a gitmeden). */
export function VariantSection({
  layer,
  readOnly,
  open,
  onToggle,
  onAdd,
  chips,
  onPick,
}: SectionProps & { chips: readonly ProductVariant[]; onPick: (variantId: string | null) => void }) {
  const [formOpen, setFormOpen] = useState(false);
  const selected = chips.find((variant) => variant.id === layer.pricing.variantId);

  return (
    <ProductSection title="Tür" summary={selected?.name ?? 'İsteğe bağlı'} open={open} onToggle={onToggle}>
      <View className="flex-row flex-wrap gap-2">
        {chips.map((variant) => {
          const on = variant.id === layer.pricing.variantId;
          return <ProductChip key={variant.id} label={variant.name} on={on} disabled={readOnly} onPress={() => onPick(on ? null : variant.id)} />;
        })}
      </View>
      {!readOnly && (
        <PhoneButton
          label="Tür Ekle"
          tone="dashed"
          onPress={() => {
            onAdd();
            setFormOpen(true);
          }}
        />
      )}
      <ProductVariantFormBox visible={formOpen} productType={layer.type} variant={null} onClose={() => setFormOpen(false)} onSaved={onPick} />
    </ProductSection>
  );
}

/** Tül, fon ve güneşlikte pile; yoksa burada eklenir ve seçilir. */
export function PleatSection({
  layer,
  readOnly,
  open,
  onToggle,
  onAdd,
  pleats,
  summary,
  onPick,
}: SectionProps & { pleats: readonly PleatType[]; summary: string; onPick: (pleatTypeId: string) => void }) {
  const [formOpen, setFormOpen] = useState(false);

  return (
    <ProductSection title="Pile" summary={summary} open={open} onToggle={onToggle}>
      {pleats.length === 0 && !readOnly && <AppText variant="subtitle">Henüz pile türünüz yok. Bir kez ekleyin, her işte hazır gelsin.</AppText>}
      <View className="flex-row flex-wrap gap-2">
        {pleats.map((pleat) => (
          <ProductChip
            key={pleat.id}
            label={`${pleat.name} ${formatPleatRatio(pleat.ratio)}`}
            on={pleat.id === layer.pricing.pleatTypeId}
            disabled={readOnly}
            onPress={() => onPick(pleat.id)}
          />
        ))}
      </View>
      {!readOnly && (
        <PhoneButton
          label="Pile Türü Ekle"
          tone="dashed"
          onPress={() => {
            onAdd();
            setFormOpen(true);
          }}
        />
      )}
      <PleatTypeFormBox visible={formOpen} pleat={null} onClose={() => setFormOpen(false)} onSaved={onPick} />
    </ProductSection>
  );
}
