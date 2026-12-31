import { TextInput, View } from 'react-native';

import { fabricPriceUnitText } from '@shared/domain/pricingPanel';
import { fabricUnitLabel, formatPleatRatio, validatePleatType } from '@shared/domain/catalog';
import { parseNum } from '@shared/domain/measurement';
import { AppText } from '../../../components/ui/AppText';
import { placeholder } from '../../../lib/placeholder';
import { useCatalogStore } from '../../../store/catalogStore';
import { TOUCH } from '../../../theme/layout';
import { firstPleat } from '../../setup/setupExample';
import { isPleatDraftEmpty } from '../../setup/setupSteps';
import { productUnit, type useSetupFlow } from '../../setup/useSetupFlow';
import { ProductChip } from '../measure/product/ProductChip';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';
import { CurtainPicture, FabricBars } from './SetupPictures';

type Flow = ReturnType<typeof useSetupFlow>;

function Question({ title, children }: { title: string; children: string }) {
  return (
    <View className="gap-1.5">
      <AppText className="font-sans-bold text-[20px]">{title}</AppText>
      <AppText variant="subtitle">{children}</AppText>
    </View>
  );
}

export function PleatStep({ flow }: { flow: Flow }) {
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const saved = pleatTypes.filter((pleat) => pleat.archivedAt === null);
  const parsed = parseNum(flow.pleat.ratio);
  const typed = parsed !== null && parsed > 0 ? parsed : null;
  const ratio = typed ?? saved[saved.length - 1]?.ratio ?? null;
  const valid = !isPleatDraftEmpty(flow.pleat) && validatePleatType(flow.pleat.name, flow.pleat.ratio, pleatTypes).ok;

  return (
    <>
      <CurtainPicture ratio={ratio} />
      <FabricBars ratio={ratio} allowanceCm={null} />
      <Question title="Tülde kaç kat kumaş kullanıyorsunuz?">
        Pencere genişliğinin kaç katı kumaş kestiğinizi yazın. Kullandığınız her pile için ayrı ad verebilirsiniz.
      </Question>
      {saved.map((pleat) => (
        <View key={pleat.id} className="flex-row items-center justify-between border-b border-line py-2">
          <AppText className="font-sans-semibold text-[16px]">{pleat.name}</AppText>
          <AppText className="font-num-semibold text-[15px]">{`${formatPleatRatio(pleat.ratio)} kat`}</AppText>
        </View>
      ))}
      <View className="flex-row gap-2">
        <View className="flex-1">
          <PhoneTextField label="Pile adı" value={flow.pleat.name} onChangeText={(name) => flow.setPleat({ ...flow.pleat, name })} {...placeholder('Pile adı')} />
        </View>
        <View className="w-28">
          <PhoneTextField
            label="Katsayı"
            value={flow.pleat.ratio}
            onChangeText={(value) => flow.setPleat({ ...flow.pleat, ratio: value })}
            keyboardType="decimal-pad"
          />
        </View>
      </View>
      <PhoneButton label="Bir Pile Daha Ekle" tone="dashed" disabled={!valid} onPress={flow.addPleat} />
    </>
  );
}

export function AllowanceStep({ flow }: { flow: Flow }) {
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  return (
    <>
      <FabricBars ratio={firstPleat(pleatTypes)?.ratio ?? 1} allowanceCm={parseNum(flow.allowance)} />
      <Question title="Kesimde ne kadar pay bırakıyorsunuz?">
        Kenar dikişi ve kesim için eklediğiniz toplam kumaş. Her tül ve fona bir kez eklenir. Pay bırakmıyorsanız 0 yazın.
      </Question>
      <View className="gap-1.5">
        <AppText variant="label">Kumaş payı</AppText>
        <View className="flex-row items-center gap-2">
          <TextInput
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
    </>
  );
}

export function ProductStep({ flow }: { flow: Flow }) {
  const { product, savedProduct, setProduct } = flow;
  return (
    <>
      <Question title="En çok sattığınız bir ürünü ekleyin">
        Kataloğun tamamını şimdi girmeniz gerekmez. Yeni ürünleri ölçü alırken de ekleyebilirsiniz, bir kez eklenen ürün hep listede kalır.
      </Question>
      {savedProduct !== null ? (
        <View className="flex-row items-center justify-between gap-3 border-b border-line py-2">
          <View className="flex-1">
            <AppText className="font-sans-semibold text-[16px]">{[savedProduct.model, savedProduct.color].filter(Boolean).join(', ')}</AppText>
            <AppText variant="subtitle">{savedProduct.brand}</AppText>
          </View>
          <AppText className="font-num-semibold text-[15px]">{fabricPriceUnitText(savedProduct)}</AppText>
        </View>
      ) : (
        <>
          <View className="gap-1.5">
            <AppText variant="label">Grup</AppText>
            <View className="flex-row gap-2">
              <ProductChip label="Kumaş" on={product.category === 'fabric'} onPress={() => setProduct({ category: 'fabric' })} />
              <ProductChip label="Mekanik" on={product.category === 'mechanical'} onPress={() => setProduct({ category: 'mechanical' })} />
            </View>
          </View>
          <PhoneTextField label="Marka" value={product.brand} onChangeText={(brand) => setProduct({ brand })} />
          <PhoneTextField label="Model" value={product.model} onChangeText={(model) => setProduct({ model })} />
          <PhoneTextField label="Renk (isteğe bağlı)" value={product.color} onChangeText={(color) => setProduct({ color })} {...placeholder('Örn. Ekru')} />
          <PhoneTextField
            label={`Birim fiyat (TL / ${fabricUnitLabel(productUnit(product.category))})`}
            value={product.priceText}
            onChangeText={(priceText) => setProduct({ priceText })}
            keyboardType="decimal-pad"
          />
          {flow.error !== null && <AppText className="text-danger-fg">{flow.error}</AppText>}
        </>
      )}
    </>
  );
}
