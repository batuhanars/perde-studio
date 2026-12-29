import { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Modal, PanResponder, Pressable, TextInput, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';

import { placeholder } from '../../../lib/placeholder';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { filterNationalIdInput, isNationalIdValid, normalizeNationalId } from '@shared/domain/nationalId';
import { createSignature, isSignatureValid, type Signature } from '@shared/domain/signature';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';
import { InkSurface } from './InkSurface';
import { createInkModel } from './inkModel';

/** Tasarım: imza alanı 1132x420 (dc.html "İMZA MODALI"); oran olarak alınır. */
const AREA_ASPECT = 1132 / 420;

interface SignaturePadProps {
  visible: boolean;
  /** "Müşteri İmzası" / "Satıcı İmzası". */
  title: string;
  /** "<ad> · Sipariş #N · <Genel Toplam> · Ölçüler teyit edilmiştir." */
  subtitle: string;
  /**
   * Müşteri imzasında T.C. Kimlik No alanı (P2) başlangıç değeriyle gösterilir; `undefined` = alan yok
   * (satıcı imzası). Onayla ikinci argümanda saklanacak değeri verir (boş = `null`).
   */
  nationalId?: string;
  onCancel: () => void;
  onConfirm: (signature: Signature, nationalId: string | null) => void;
}

interface PadBodyProps extends Omit<SignaturePadProps, 'visible'> {
  cardWidth: number;
}

function SignaturePadBody({ title, subtitle, nationalId, onCancel, onConfirm, cardWidth }: PadBodyProps) {
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [valid, setValid] = useState(false);
  const [idText, setIdText] = useState(nationalId ?? '');
  const areaRef = useRef(area);
  areaRef.current = area;
  // Klavye ve imza alanı (P2/7): klavye açılınca modal küçülür ve alan yeniden ölçülür; çizgi koordinatı
  // eski boyutta kalır. Bu yüzden (a) T.C. alanına odaklanınca alanın o anki (klavyesiz) boyutu kilitlenir,
  // klavye kapanana kadar yeni ölçüler yok sayılır; (b) klavye açıkken alana dokunmak yalnız klavyeyi
  // kapatır, çizim başlatmaz.
  const lockedRef = useRef(false);
  const lastLayoutRef = useRef(area);
  const keyboardOpenRef = useRef(false);
  const strokeActiveRef = useRef(false);
  const idValid = isNationalIdValid(idText);

  function unlockArea() {
    lockedRef.current = false;
    const latest = lastLayoutRef.current;
    setArea((current) => (current.width === latest.width && current.height === latest.height ? current : latest));
  }

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => {
      keyboardOpenRef.current = true;
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      keyboardOpenRef.current = false;
      unlockArea();
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Ink bir kez kurulur; geçerlilik yalnız eşik geçilince state'i değiştirir (hareket başına render yok).
  const ink = useMemo(
    () =>
      createInkModel((model) => {
        const { width, height } = areaRef.current;
        setValid(isSignatureValid(createSignature(width, height, model.strokes)));
      }),
    [],
  );
  useEffect(() => () => ink.dispose(), [ink]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (event) => {
          if (keyboardOpenRef.current || lockedRef.current) {
            // Klavye açıkken dokunuş yalnız klavyeyi kapatır; çizgi başlamaz.
            strokeActiveRef.current = false;
            Keyboard.dismiss();
            return;
          }
          strokeActiveRef.current = true;
          ink.beginStroke(event.nativeEvent.locationX, event.nativeEvent.locationY);
        },
        onPanResponderMove: (event) => {
          if (strokeActiveRef.current) ink.extendStroke(event.nativeEvent.locationX, event.nativeEvent.locationY);
        },
        onPanResponderRelease: () => {
          strokeActiveRef.current = false;
        },
      }),
    [ink],
  );

  function handleLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    lastLayoutRef.current = { width, height };
    if (lockedRef.current) return; // klavye açıkken ölçüm kilitli (yukarıdaki not)
    setArea((current) => (current.width === width && current.height === height ? current : { width, height }));
  }

  function handleConfirm() {
    const storedId = normalizeNationalId(idText);
    if (storedId === undefined) return; // 1-10 hane: Onayla zaten pasif
    const signature = createSignature(area.width, area.height, ink.strokes);
    if (isSignatureValid(signature)) onConfirm(signature, nationalId === undefined ? null : storedId);
  }

  return (
    <View className="overflow-hidden rounded-[18px] bg-white" style={{ width: cardWidth }}>
      <View className="flex-row items-center justify-between gap-3 border-b border-line-faint px-6 pb-3.5 pt-[18px]">
        <View className="flex-1 gap-0.5">
          <AppText variant="title" className="text-[22px]">
            {title}
          </AppText>
          <AppText variant="body" className="font-sans-medium text-[14.5px] text-text-muted">
            {subtitle}
          </AppText>
        </View>
        <Pressable
          onPress={onCancel}
          accessibilityLabel="Kapat"
          className="items-center justify-center rounded-xl border border-line"
          style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
        >
          <MaterialIcons name="close" size={22} className="text-text-secondary" />
        </Pressable>
      </View>

      {nationalId !== undefined && (
        <View className="gap-1 border-b border-line-faint px-6 py-3">
          <View className="flex-row items-center gap-3">
            <AppText variant="label" className="font-sans-semibold text-[14.5px] text-text-secondary">
              T.C. Kimlik No (isteğe bağlı)
            </AppText>
            <TextInput
              allowFontScaling={false}
              value={idText}
              onChangeText={(text) => setIdText(filterNationalIdInput(text))}
              onFocus={() => {
                // Klavye açılmadan önceki boyutu kilitle (yukarıdaki not).
                lockedRef.current = true;
              }}
              onBlur={() => {
                // Yazılım klavyesi yoksa (donanım klavyesi) keyboardDidHide gelmez; kilit buradan açılır.
                if (!keyboardOpenRef.current) unlockArea();
              }}
              keyboardType="number-pad"
              maxLength={11}
              accessibilityLabel="T.C. Kimlik No"
              {...placeholder('11 hane')}
              className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 font-num-semibold text-[17px] text-text"
              style={{ flex: 1, maxWidth: 240, height: TOUCH.fieldHeight }}
            />
          </View>
          {!idValid && (
            <AppText variant="body" className="font-sans-semibold text-[13px] text-eksik-dark">
              11 hane olmalı
            </AppText>
          )}
        </View>
      )}

      <View className="px-6 py-[22px]">
        <View
          className="overflow-hidden rounded-[14px] border-2 border-line bg-white"
          style={{ aspectRatio: AREA_ASPECT, width: '100%' }}
          onLayout={handleLayout}
          accessibilityLabel="İmza alanı"
        >
          {area.width > 0 && <InkSurface ink={ink} width={area.width} height={area.height} />}
          <View className="absolute h-px bg-line-softer" style={{ left: '5%', right: '5%', bottom: '15%' }} pointerEvents="none" />
          <AppText
            variant="body"
            className="absolute text-center font-sans-semibold text-[15px] text-hint-muted"
            style={{ left: 0, right: 0, bottom: '5%' }}
            pointerEvents="none"
          >
            Parmağınızla ya da kalemle imzalayın
          </AppText>
          {/* Dokunma katmanı: en üstte, çocuksuz; locationX/Y hep bu alana göre. */}
          <View className="absolute inset-0" {...responder.panHandlers} />
        </View>
      </View>

      <View className="flex-row items-center justify-between gap-3 px-6 pb-[22px]">
        <Pressable
          onPress={() => {
            ink.clear();
            setValid(false);
          }}
          accessibilityLabel="Temizle"
          className="items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-7"
          style={{ minHeight: TOUCH.buttonMin }}
        >
          <AppText variant="body" className="font-sans-bold text-[17px] text-text-secondary">
            Temizle
          </AppText>
        </Pressable>
        <View className="flex-row gap-3">
          <Pressable
            onPress={onCancel}
            accessibilityLabel="Vazgeç"
            className="items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-6"
            style={{ minHeight: TOUCH.buttonMin }}
          >
            <AppText variant="body" className="font-sans-semibold text-[17px] text-text-secondary">
              Vazgeç
            </AppText>
          </Pressable>
          <Pressable
            onPress={handleConfirm}
            disabled={!valid || !idValid}
            accessibilityLabel="Onayla"
            accessibilityState={{ disabled: !valid || !idValid }}
            className={`items-center justify-center rounded-xl px-10 ${valid && idValid ? 'bg-primary' : 'bg-primary/40'}`}
            style={{ minHeight: TOUCH.buttonMin }}
          >
            <AppText variant="body" className="font-sans-bold text-[19px] text-white">
              Onayla
            </AppText>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/**
 * İmza modalı (Sözleşme + İmza S-h): tam ekran kaplama, geniş beyaz imza alanı,
 * altında taban çizgisi ve ipucu. Kalem (Apple Pencil) dokunma olarak gelir,
 * ayrım yapılmaz. "Onayla" boşta ve çok kısa çizgide pasif. Gövde yalnız açıkken
 * mount edilir: her açılış temiz alan.
 */
export function SignaturePad({ visible, title, subtitle, nationalId, onCancel, onConfirm }: SignaturePadProps) {
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = clampWidth(screenWidth, LAYOUT.signatureModal);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} supportedOrientations={['landscape', 'portrait']}>
      {visible && (
        <View className="flex-1 items-center justify-center bg-overlay/55 p-4">
          <SignaturePadBody title={title} subtitle={subtitle} nationalId={nationalId} onCancel={onCancel} onConfirm={onConfirm} cardWidth={cardWidth} />
        </View>
      )}
    </Modal>
  );
}
