import { useState } from 'react';
import { View } from 'react-native';

import type { Fabric } from '@shared/domain/catalog';
import { catalogDrift, formatMoney, formatMoneyAmount, formatQuantity, formatQuantityNumber } from '@shared/domain/pricing';
import { fabricPriceUnitText } from '@shared/domain/pricingPanel';
import { AppText } from '../../../../components/ui/AppText';
import { useMeasurementStore } from '../../../../store/measurementStore';
import { PhoneButton } from '../../PhoneButton';
import { AllowanceSheet } from '../../settings/AllowanceSheet';
import { MeasureField } from '../MeasureField';
import { ProductSection } from './ProductSection';
import type { FieldSectionProps } from './SizeSection';

/** Fiyat: miktar (önerilen soluk, "önerilene dön"), birim fiyat, katalog fiyatı değiştiyse güncelle. */
export function PriceSection({
  item,
  windowId,
  fabric,
  readOnly,
  open,
  onToggle,
  activeRef,
}: FieldSectionProps & { windowId: string; fabric: Fabric | null }) {
  const { layer, quantity, keypad } = item;
  const { quantity: amount, unitPrice, quantityManual } = layer.pricing;
  const active = keypad.session.target;
  const [allowanceOpen, setAllowanceOpen] = useState(false);
  const noAllowance = quantity.missing === 'allowance';
  const unitText = quantity.unit === 'm2' ? 'm²' : quantity.unit;
  const drifted = !readOnly && catalogDrift(layer, fabric) !== null ? fabric : null;
  const summary =
    amount === null && unitPrice === null
      ? 'Girilmedi'
      : `${formatQuantity(amount, quantity.unit)} × ${unitPrice === null ? '?' : formatMoney(unitPrice)}`;

  return (
    <ProductSection title="Fiyat" summary={summary} open={open} onToggle={onToggle}>
      <View className="flex-row gap-2">
        <MeasureField
          stacked
          optional
          label={`Miktar (${unitText})`}
          value={amount}
          display={amount === null ? '' : formatQuantityNumber(amount, quantity.unit)}
          editing={active === 'quantity' ? keypad.session.text : null}
          fresh={!keypad.session.typed}
          derived={!quantityManual}
          disabled={readOnly}
          onPress={() => keypad.open('quantity')}
          activeRef={activeRef}
        />
        <MeasureField
          stacked
          optional
          label="Birim fiyat (TL)"
          value={unitPrice}
          display={unitPrice === null ? '' : formatMoneyAmount(unitPrice)}
          editing={active === 'price' ? keypad.session.text : null}
          fresh={!keypad.session.typed}
          disabled={readOnly}
          onPress={() => keypad.open('price')}
          activeRef={activeRef}
        />
      </View>
      {noAllowance ? (
        <>
          <AppText variant="subtitle">Kumaş payı girilmemiş, bu yüzden miktar hesaplanamıyor.</AppText>
          {!readOnly && (
            <PhoneButton
              label="Kumaş Payını Gir"
              tone="dashed"
              onPress={() => {
                keypad.close();
                setAllowanceOpen(true);
              }}
            />
          )}
        </>
      ) : (
        quantity.hint !== null && <AppText variant="subtitle">{quantity.hint}</AppText>
      )}
      {allowanceOpen && <AllowanceSheet onClose={() => setAllowanceOpen(false)} onSaved={item.suggestAfterAllowance} />}
      {quantity.showReset && !readOnly && !noAllowance && (
        <PhoneButton
          tone="outline"
          label={quantity.suggested === null ? 'Önerilene dön' : `Önerilene dön (${formatQuantity(quantity.suggested, quantity.unit)})`}
          onPress={() => {
            keypad.close();
            useMeasurementStore.getState().resetLayerQuantity(windowId, layer.id);
          }}
        />
      )}
      {drifted !== null && (
        <View className="flex-row items-center gap-3">
          <AppText variant="subtitle" className="min-w-0 flex-1">{`Katalogda değişti: ${fabricPriceUnitText(drifted)}`}</AppText>
          <PhoneButton
            label="Güncelle"
            tone="outline"
            onPress={() => {
              keypad.close();
              useMeasurementStore.getState().setLayerFabric(windowId, layer.id, drifted.id);
            }}
          />
        </View>
      )}
    </ProductSection>
  );
}
