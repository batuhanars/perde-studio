import { useState } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { PRODUCT_TYPES, positionLabel, productTypeLabel } from '../../../domain/product';
import type { ProductPosition, ProductType, Window } from '../../../domain/types';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';
import { PositionScheme } from './PositionScheme';

interface ProductPickerProps {
  visible: boolean;
  win: Window;
  onClose: () => void;
  onAdd: (type: ProductType, position: ProductPosition) => void;
}

/**
 * "Perde Ekle" penceresi (F0-8, F0-9 — contract §7i).
 *
 * **Tasarımın dört adımının ikisi Faz 0 dışı.** Tasarım (`Perde Olcu
 * Ekrani.dc.html` satır 505-620) `1 · Ürün Tipi · 2 · Kumaş Kataloğu ·
 * 3 · Konum · 4 · Miktar ve Fiyat` çiziyor; isterlerin F0 kapsam listesi
 * *"Faz 0'da OLMAYACAK: … fiyat … kumaş kataloğu"* diyor. Burada yalnız
 * **tip** ve **konum** var — `ProductLayer` tipi de zaten bunu söylüyordu.
 * Tasarımın sabit 1060x876 kutusu da bu yüzden alınmadı; kutu içeriğe göre
 * boyutlanıyor (ve şablon seçicinin oranını paylaşıyor).
 *
 * Varsayılan konum "Tam genişlik" — bir şey seçmeden eklenebilmeli, ama
 * varsayılan bir PARÇA seçmek ustanın söylemediği bir konumu ona mal ederdi.
 * "Tam genişlik" en az iddialı olan.
 */
export function ProductPicker({ visible, win, onClose, onAdd }: ProductPickerProps) {
  const { width: screenWidth } = useWindowDimensions();
  const pickerWidth = clampWidth(screenWidth, LAYOUT.templatePicker);

  const [type, setType] = useState<ProductType | null>(null);
  const [position, setPosition] = useState<ProductPosition>({ kind: 'fullWidth' });

  function handleClose() {
    // Pencere her açılışta temiz başlasın: yarım kalmış bir seçim bir sonraki
    // perdeye sessizce taşınmasın.
    setType(null);
    setPosition({ kind: 'fullWidth' });
    onClose();
  }

  function handleAdd() {
    if (type === null) return;
    onAdd(type, position);
    handleClose();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View className="flex-1 items-center justify-center bg-black/40">
        <View
          className="overflow-hidden rounded-[18px] bg-surface-raised"
          style={{ width: pickerWidth, maxHeight: '90%' }}
        >
          <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
            <AppText variant="title">Perde Ekle</AppText>
            <Pressable
              onPress={handleClose}
              className="items-center justify-center rounded-xl border border-line"
              style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
            >
              <MaterialIcons name="close" size={22} className="text-text-secondary" />
            </Pressable>
          </View>

          <ScrollView contentContainerClassName="gap-4 p-6">
            <View className="gap-2">
              <AppText variant="label" className="text-[12px] font-sans-bold tracking-[0.1em] text-text-label">
                1 · Ürün Tipi
              </AppText>
              {/* Tasarım 6 sütunluk sabit grid kuruyor; burada sarmalayan bir
                  satır — dar tablette sıkışıp dokunma hedefini bozmasın
                  (contract §3: piksel sabitli yerleşim yok). */}
              <View className="flex-row flex-wrap gap-3">
                {PRODUCT_TYPES.map((definition) => {
                  const on = definition.type === type;
                  return (
                    <Pressable
                      key={definition.type}
                      onPress={() => setType(definition.type)}
                      style={{ height: TOUCH.productType, minWidth: 120, flexGrow: 1, flexBasis: 0 }}
                      className={
                        on
                          ? 'items-center justify-center rounded-xl bg-primary'
                          : 'items-center justify-center rounded-xl border-[1.5px] border-line-soft bg-white'
                      }
                    >
                      <AppText
                        variant="body"
                        className={
                          on ? 'font-sans-bold text-[19px] text-white' : 'font-sans-bold text-[19px] text-text'
                        }
                      >
                        {definition.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View className="gap-2">
              <AppText variant="label" className="text-[12px] font-sans-bold tracking-[0.1em] text-text-label">
                2 · Konum
              </AppText>
              <View className="gap-2.5 rounded-xl border border-line-soft bg-white p-3.5">
                <PositionScheme segments={win.widthSegments} selected={position} onSelect={setPosition} />
                <View
                  className="justify-center rounded-[10px] border border-primary-border bg-primary-light px-3"
                  style={{ minHeight: TOUCH.rowMin }}
                >
                  <AppText variant="body" className="font-sans-bold text-[15px] text-primary-dark">
                    {type === null
                      ? 'Önce ürün tipi seçin'
                      : `${productTypeLabel(type)} · ${positionLabel(position, win.widthSegments)}`}
                  </AppText>
                </View>
              </View>
            </View>
          </ScrollView>

          <View className="border-t border-line bg-white p-4">
            <Pressable
              onPress={handleAdd}
              disabled={type === null}
              style={{ minHeight: TOUCH.buttonMin, maxHeight: TOUCH.buttonMax }}
              className={
                type === null
                  ? 'items-center justify-center rounded-[10px] bg-line'
                  : 'items-center justify-center rounded-[10px] bg-primary'
              }
            >
              <AppText
                variant="body"
                className={
                  type === null
                    ? 'font-sans-bold text-base text-text-label'
                    : 'font-sans-bold text-base text-white'
                }
              >
                Tuvale Ekle
              </AppText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
