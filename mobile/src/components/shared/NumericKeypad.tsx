import { useState } from 'react';
import { type LayoutChangeEvent, Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { AppText } from '../ui/AppText';
import { evaluateKeypadInput, isEmptyKeypadInput } from '@shared/domain/measurement';
import type { Measurement } from '@shared/domain/types';
import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';
import { computeKeypadPosition, type Rect } from './keypadPosition';
import { KeypadKeys } from './KeypadKeys';
import { KEYPAD_NOTE_HEIGHT, KEYPAD_NOTE_LINE_HEIGHT, KEYPAD_NOTE_LINES, KEYPAD_VALUE_ROW_HEIGHT, keypadNoteText } from './keypadNote';
import { useKeypadInput } from './useKeypadInput';

interface NumericKeypadProps {
  /** Alan etiketi — örn. "Cam", "Sol Yükseklik". */
  fieldLabel: string;
  /**
   * Alanın DÜZENLEME ÖNCESİ (saklı) değeri. Girişe ÖN-DOLDURULMAZ (G4b
   * düzeltmesi) — giriş boşken bu değer yalnız soluk tonda REFERANS olarak
   * gösterilir, usta neyin yerine yazdığını görsün diye.
   */
  currentValue: Measurement;
  /** Düzenlenen alanın `measureInWindow` ile ölçülen ekran dikdörtgeni. */
  fieldRect: Rect;
  /** `Tamam` veya `Sil` ile çağrılır — hesaplanan/`null` değeri store'a yazmak çağıranın işi. */
  onSubmit: (value: Measurement) => void;
  /** Arka perdeye dokununca — değişiklik yapmadan kapat. */
  onClose: () => void;
  /**
   * Yalnız `Tamam`a basılınca çağrılır (Teslim J7), `onClose`dan SONRA; arka perdeye
   * dokunarak kapanışta çağrılmaz. Zincirleme alan akışında (Genişlik → Yükseklik) "bitti"
   * ile "vazgeçildi"yi ayırır. Verilmezse davranış aynı.
   */
  onDone?: () => void;
  /**
   * Birimsiz kip (Fiyat contract P3 madde 1): ölçü olmayan alanlar için (kumaş
   * payı `cm`, miktar `mt`/`m²`, birim fiyat `TL`). Verilirse cm/mt çipleri ve
   * ölçü ipucu gizlenir, boş alan `?` yerine boş görünür, girilen değer
   * OLDUĞU GİBİ döner (×100 dönüşümü yok) ve metin değeri sabit sonek olarak
   * gösterilir. Verilmezse ölçü kipi (bugünkü davranış).
   */
  unitSuffix?: string;
  /**
   * Üst sınır (Teslim Revize A, A-d; ör. iskonto yüzdesi 100). Yalnız birimsiz
   * kipte anlamlı. Değer sınırı aşarsa Tamam değeri yazmaz, kutu açık kalır ve
   * `maxMessage` kehribar renkte görünür.
   */
  max?: number;
  maxMessage?: string;
  /**
   * Alt sınır (Teslim Revize AG; iskonto böleni 1). `max` deseni, ama sınırın KENDİSİ de geçersiz: değer `min`den
   * büyük olmalı. Aşağıdaysa Tamam değeri yazmaz, kutu açık kalır ve `minMessage` görünür. Yalnız birimsiz kipte.
   */
  min?: number;
  minMessage?: string;
  /**
   * Canlı ipucu satırı (A-d): yazılan değerin (`+` dahil hesaplanmış, boşsa
   * `null`) bir karşılığını döndürür; `null` dönerse satır görünmez.
   */
  hint?: (value: number | null) => string | null;
}

/** Ekran kenarından bırakılan pay (dp) — contract bunun tam değerini vermiyor, DEV kararı. */
const EDGE_MARGIN = 16;

/**
 * Sayısal tuş takımı (F0-7, contract §7f). Tasarımdan birebir çıkarıldı
 * (`Perde Olcu Ekrani.dc.html` satır 440-470, 749-768) — ancak tasarımın
 * kendi `Tamam` hesaplama kodu (`Number(st.a) + Number(st.b)`) KOPYALANMADI;
 * bu, isterler §7.4'ün tam olarak uyardığı hata (`Number("5,60")` = `NaN`).
 * Burada `evaluateKeypadInput`/`evaluateKeypadInputInUnit` kullanılıyor.
 *
 * Konum tasarımın sabit `br`/`tl`/`left` değerleriyle DEĞİL, düzenlenen
 * alanın ölçülen ekran dikdörtgeninden hesaplanıyor (`computeKeypadPosition`,
 * saf fonksiyon, ayrı testli). Kutunun kendi boyutu (özellikle yüksekliği,
 * içerik satırlarına bağlı) `onLayout`'tan ölçülüp konum ONDAN SONRA
 * hesaplanıyor; ölçülene kadar kutu görünmez (`opacity: 0`) — yanlış
 * konumda bir kare gösterip sonra sıçramasın diye.
 *
 * cm/mt: tuş takımı **cm** ile açılır. `mt` seçiliyken sıra önemli — önce
 * `evaluateKeypadInput` ile hesaplanır, SONRA ×100 yapılır
 * (`evaluateKeypadInputInUnit`). Birim değişimi zaten yazılmış rakamları
 * GERİYE DÖNÜK çevirmez, yalnız `Tamam`daki son dönüşümü etkiler.
 *
 * **Ön-doldurma YOK (G4b düzeltmesi).** İlk sürüm alanın mevcut değerini
 * girişe ön-dolduruyordu ("⌫" ile tek basamak düzeltme kolay olsun diye) —
 * ama bu sessiz bir ölçü hatası riski taşıyordu: alanda `9` varken usta
 * `6` yazarsa sonuç `96` olur, makul görünen ama YANLIŞ bir ölçü (oda adı
 * ekleme akışındaki `Oda 1Salon` hatasıyla aynı sınıf). Tuş takımı artık
 * her zaman BOŞ girişle açılır; saklı değer yalnız referans satırında
 * soluk tonda gösterilir (`isEmptyKeypadInput` `true` iken). Boş girişle
 * `Tamam`a basmak saklı değeri KORUR, silmez.
 *
 * Tuş kuralları ve giriş durumu `keypadInput` / `useKeypadInput`te; telefonun sabit paneli de onu kullanır.
 */
export function NumericKeypad({
  fieldLabel,
  currentValue,
  fieldRect,
  onSubmit,
  onClose,
  onDone,
  unitSuffix,
  max,
  maxMessage,
  min,
  minMessage,
  hint,
}: NumericKeypadProps) {
  const unitless = unitSuffix !== undefined;
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const { state, display: displayState, press, setUnit } = useKeypadInput({
    currentValue,
    unitless,
    min,
    max,
    onSubmit,
  });
  const { a, op, b, unit } = state;
  const overMax = state.violation === 'max';
  const underMin = state.violation === 'min';
  const [boxSize, setBoxSize] = useState<{ width: number; height: number } | null>(null);

  const boxWidth = clampWidth(screenWidth, LAYOUT.keypadBox);

  function handleBoxLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setBoxSize({ width, height });
  }

  function pressKey(label: string) {
    if (!press(label)) return;
    onClose();
    onDone?.();
  }

  const hintText =
    hint !== undefined && !isEmptyKeypadInput({ a, op, b }) ? hint(evaluateKeypadInput({ a, op, b })) : null;

  const noteText = keypadNoteText({
    overMaxText: overMax ? (maxMessage ?? `En fazla ${max}`) : underMin ? (minMessage ?? `${min}'den büyük olmalı`) : null,
    hintText,
    displayHint: displayState.hint,
  });

  const position = boxSize
    ? computeKeypadPosition(
        fieldRect,
        { width: screenWidth, height: screenHeight },
        boxSize,
        EDGE_MARGIN
      )
    : null;

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        {/* Arka perde — dokununca kapanır (contract §7f). Cihazda
            NativeWind'in `bg-overlay/28` opaklık-değiştiricisi beklenen
            kararmayı üretmedi (perde görünmüyordu, yalnız dokunma hedefi
            vardı) — güvenilir render için düz `rgba(...)` inline style'a
            geçildi. `overlay` (#0E201F) token'ı yine tek kaynak; buradaki
            değer o tokenin birebir rgba karşılığı. */}
        <Pressable
          onPress={onClose}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(14, 32, 31, 0.28)' }}
        />

        {/* Kutu — arka perdenin kardeşi (üstünde), boş alanına dokunmak
            perdeye düşmesin diye no-op Pressable ile sarıldı. */}
        <Pressable
          onPress={() => {}}
          onLayout={handleBoxLayout}
          className="absolute overflow-hidden rounded-[18px] bg-white"
          style={{
            width: boxWidth,
            left: position?.x ?? 0,
            top: position?.y ?? 0,
            opacity: position ? 1 : 0,
            // RN'in shadow* stilleri className üzerinden token okuyamaz —
            // tailwind.config.js'teki `overlay` (#0E201F) token'ının birebir
            // kopyası, contract §7f'nin `rgba(14,32,31,.35)` gölgesi.
            shadowColor: '#0E201F',
            shadowOffset: { width: 0, height: 24 },
            shadowOpacity: 0.35,
            shadowRadius: 60,
            elevation: 24,
          }}
        >
          <View className="flex-row items-start justify-between gap-3 border-b border-line-softer pb-3 pl-5 pr-5 pt-4">
            <View className="shrink gap-0.5">
              <AppText variant="label" className="text-[13px] tracking-[0.08em] text-text-label">
                {fieldLabel}
              </AppText>
              <View
                className="flex-row items-baseline gap-2"
                style={{ height: KEYPAD_VALUE_ROW_HEIGHT, alignItems: 'center' }}
              >
                <AppText
                  variant="measurement"
                  className={
                    // Bos: SAKLI degerin soluk/referans gorunumu — kucuk
                    // punto + %60 opaklik, aktif yazidan gorsel olarak
                    // acikca ayrissin (G4b: "usta neyin yerine yazdigini
                    // gorsun"). Referans EKSIKSE ("Sil" sonrasi ya da hic
                    // deger girilmemisse) kehribar renk (G10j-1).
                    displayState.isReference
                      ? `font-num-bold text-[28px] opacity-60 ${displayState.isMissing ? 'text-eksik-text' : 'text-text-muted'}`
                      : `font-num-bold text-text ${op !== null ? 'text-[34px]' : 'text-[44px]'}`
                  }
                  style={{ lineHeight: KEYPAD_VALUE_ROW_HEIGHT }}
                >
                  {displayState.text}
                </AppText>
                {unitless && (
                  <AppText variant="body" className="font-sans-semibold text-[18px] text-text-muted">
                    {unitSuffix}
                  </AppText>
                )}
              </View>
              {/* İki satır, sabit yükseklik: başlık içeriği (boş referans + açıklama, yazılan değer,
                  canlı ipucu, uyarı) ne olursa olsun kutu ve tuşlar kaymaz (A1-d, A1-e, E1). */}
              <View style={{ height: KEYPAD_NOTE_HEIGHT, maxWidth: 300, overflow: 'hidden' }}>
                <AppText
                  variant="subtitle"
                  numberOfLines={KEYPAD_NOTE_LINES}
                  ellipsizeMode="tail"
                  className={
                    overMax || underMin
                      ? 'font-sans-semibold text-[13px] text-eksik-text'
                      : displayState.isReference && displayState.isMissing
                        ? 'text-[13px] text-eksik-hint'
                        : 'text-[13px] text-text-muted'
                  }
                  style={{ lineHeight: KEYPAD_NOTE_LINE_HEIGHT }}
                >
                  {noteText}
                </AppText>
              </View>
            </View>

            {!unitless && <View className="flex-row gap-2">
              <Pressable
                onPress={() => setUnit('cm')}
                className={
                  unit === 'cm'
                    ? 'rounded-full border border-primary bg-primary px-3 py-1.5'
                    : 'rounded-full border border-line bg-white px-3 py-1.5'
                }
              >
                <AppText variant="body" className={unit === 'cm' ? 'font-sans-semibold text-white' : 'font-sans-semibold text-text-secondary'}>
                  cm
                </AppText>
              </Pressable>
              <Pressable
                onPress={() => setUnit('m')}
                className={
                  unit === 'm'
                    ? 'rounded-full border border-primary bg-primary px-3 py-1.5'
                    : 'rounded-full border border-line bg-white px-3 py-1.5'
                }
              >
                <AppText variant="body" className={unit === 'm' ? 'font-sans-semibold text-white' : 'font-sans-semibold text-text-secondary'}>
                  mt
                </AppText>
              </Pressable>
            </View>}
          </View>

          <View className="gap-2.5 px-4 pb-4 pt-3.5">
            <KeypadKeys onPress={pressKey} keyHeight={TOUCH.keypadKey} />
          </View>
        </Pressable>
      </View>
    </Modal>
  );
}
