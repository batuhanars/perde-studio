import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { useCatalogStore } from '../../../store/catalogStore';
import { EXAMPLE_HEIGHT_CM, EXAMPLE_WIDTH_CM, exampleBill } from '@shared/domain/setupExample';

function Line({ label, value, total = false }: { label: string; value: string; total?: boolean }) {
  const missing = value === '?';
  return (
    <View className={`flex-row items-center justify-between gap-3 py-2 ${total ? '' : 'border-b border-line'}`}>
      <AppText className={`flex-1 ${total ? 'font-sans-bold text-[17px]' : 'text-[15px]'}`}>{label}</AppText>
      <AppText className={`font-num-bold ${total ? 'text-[22px]' : 'text-[16px]'} ${missing ? 'text-eksik-text' : ''}`}>{value}</AppText>
    </View>
  );
}

export function SetupResult() {
  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const settings = useCatalogStore((state) => state.settings);
  const bill = exampleBill(fabrics, pleatTypes, settings);
  const measure = bill.mechanical ? `${EXAMPLE_WIDTH_CM} × ${EXAMPLE_HEIGHT_CM} cm` : `${EXAMPLE_WIDTH_CM} cm genişliğinde`;
  return (
    <>
      <AppText variant="subtitle">{`${measure} bir pencerede hesabınız böyle çıkar:`}</AppText>
      <View className="rounded-[14px] border border-line bg-white px-4 py-1">
        {bill.rows.map((row) => (
          <Line key={row.label} label={row.label} value={row.value} />
        ))}
        <Line label="Tutar" value={bill.total} total />
      </View>
      <AppText variant="subtitle">
        {bill.complete
          ? 'Miktarı ve fiyatı her üründe elle değiştirebilirsiniz.'
          : 'Soru işaretli bilgiler ölçü sırasında sorulur. Ayarlar’dan da girebilirsiniz.'}
      </AppText>
    </>
  );
}
