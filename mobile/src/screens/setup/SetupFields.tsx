import { TextInput, View } from 'react-native';

import { fabricUnitLabel, validatePleatType } from '@shared/domain/catalog';
import { useFieldChain } from '../../components/shared/useFieldChain';
import { AppText } from '../../components/ui/AppText';
import { placeholder } from '../../lib/placeholder';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';
import { ProductChip } from '../phone/measure/product/ProductChip';
import { PhoneButton } from '../phone/PhoneButton';
import { PhoneTextField } from '../phone/PhoneTextField';
import { isPleatDraftEmpty } from './setupSteps';
import { productUnit, type useSetupFlow } from './useSetupFlow';

/** Kurulum sorularının alanları; telefon ve tablet aynısını çizer, yalnız dizilişi farklıdır (`wide`). */
type Flow = ReturnType<typeof useSetupFlow>;

export function PleatFields({ flow, wide = false }: { flow: Flow; wide?: boolean }) {
  const chain = useFieldChain(2);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const valid = !isPleatDraftEmpty(flow.pleat) && validatePleatType(flow.pleat.name, flow.pleat.ratio, pleatTypes).ok;
  return (
    <>
      <View className={wide ? 'flex-row gap-4' : 'flex-row gap-2'}>
        <View className="flex-1">
          <PhoneTextField {...chain.field(0)} label="Pile adı" value={flow.pleat.name} onChangeText={(name) => flow.setPleat({ ...flow.pleat, name })} {...placeholder('Pile adı')} />
        </View>
        <View className={wide ? 'flex-1' : 'w-28'}>
          <PhoneTextField
            {...chain.field(1)}
            label="Katsayı"
            value={flow.pleat.ratio}
            onChangeText={(ratio) => flow.setPleat({ ...flow.pleat, ratio })}
            keyboardType="decimal-pad"
          />
        </View>
      </View>
      <PhoneButton label="Bir Pile Daha Ekle" tone="dashed" disabled={!valid} onPress={flow.addPleat} />
    </>
  );
}

export function AllowanceField({ flow }: { flow: Flow }) {
  const chain = useFieldChain(1);
  return (
    <View className="gap-1.5">
      <AppText variant="label">Kumaş payı</AppText>
      <View className="flex-row items-center gap-2">
        <TextInput
          {...chain.field(0)}
          allowFontScaling={false}
          accessibilityLabel="Kumaş payı"
          value={flow.allowance}
          onChangeText={flow.setAllowance}
          keyboardType="decimal-pad"
          className="flex-1 rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text"
          style={{ height: TOUCH.fieldHeight }}
        />
        <AppText variant="subtitle">cm</AppText>
      </View>
    </View>
  );
}

/** İki alan yan yana (`wide`) ya da alt alta. */
function Pair({ wide, children }: { wide: boolean; children: [React.ReactNode, React.ReactNode] }) {
  if (!wide) return <>{children}</>;
  return (
    <View className="flex-row gap-4">
      <View className="flex-1">{children[0]}</View>
      <View className="flex-1">{children[1]}</View>
    </View>
  );
}

export function ProductFields({ flow, wide = false }: { flow: Flow; wide?: boolean }) {
  const { product, setProduct } = flow;
  const chain = useFieldChain(4);
  return (
    <>
      <View className="gap-1.5">
        <AppText variant="label">Grup</AppText>
        <View className="flex-row gap-2">
          <ProductChip label="Kumaş" on={product.category === 'fabric'} onPress={() => setProduct({ category: 'fabric' })} />
          <ProductChip label="Mekanik" on={product.category === 'mechanical'} onPress={() => setProduct({ category: 'mechanical' })} />
        </View>
      </View>
      <Pair wide={wide}>
        <PhoneTextField {...chain.field(0)} label="Marka" value={product.brand} onChangeText={(brand) => setProduct({ brand })} />
        <PhoneTextField {...chain.field(1)} label="Model" value={product.model} onChangeText={(model) => setProduct({ model })} />
      </Pair>
      <Pair wide={wide}>
        <PhoneTextField {...chain.field(2)} label="Renk (isteğe bağlı)" value={product.color} onChangeText={(color) => setProduct({ color })} {...placeholder('Örn. Ekru')} />
        <PhoneTextField
          {...chain.field(3)}
          label={`Birim fiyat (TL / ${fabricUnitLabel(productUnit(product.category))})`}
          value={product.priceText}
          onChangeText={(priceText) => setProduct({ priceText })}
          keyboardType="decimal-pad"
        />
      </Pair>
      {flow.error !== null && <AppText className="text-danger-fg">{flow.error}</AppText>}
    </>
  );
}
