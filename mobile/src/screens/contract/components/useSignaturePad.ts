import { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, PanResponder, type LayoutChangeEvent } from 'react-native';

import { filterNationalIdInput, isNationalIdValid, normalizeNationalId } from '@shared/domain/nationalId';
import { createSignature, isSignatureValid, type Signature } from '@shared/domain/signature';
import { createInkModel } from './inkModel';

/**
 * İmza alanının çizim, ölçü kilidi ve klavye mantığı; tablet penceresi (`SignaturePad`) ve telefonun alt penceresi
 * aynısını kullanır. Alan her mount'ta temiz başlar. `initialNationalId` `undefined` ise T.C. alanı yoktur.
 */
export function useSignaturePad(initialNationalId: string | undefined) {
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [valid, setValid] = useState(false);
  const [idText, setIdText] = useState(initialNationalId ?? '');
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

  /** Geçerli değilse `null`; kimlik no boşsa (ya da alan yoksa) `nationalId: null`. */
  function read(): { signature: Signature; nationalId: string | null } | null {
    const storedId = normalizeNationalId(idText);
    if (storedId === undefined) return null; // 1-10 hane: düğme zaten pasif
    const signature = createSignature(area.width, area.height, ink.strokes);
    if (!isSignatureValid(signature)) return null;
    return { signature, nationalId: initialNationalId === undefined ? null : storedId };
  }

  return {
    area,
    ink,
    panHandlers: responder.panHandlers,
    handleLayout,
    idText,
    idValid,
    canConfirm: valid && idValid,
    changeId: (text: string) => setIdText(filterNationalIdInput(text)),
    // Klavye açılmadan önceki boyutu kilitle (yukarıdaki not).
    lockArea: () => {
      lockedRef.current = true;
    },
    // Yazılım klavyesi yoksa (donanım klavyesi) keyboardDidHide gelmez; kilit buradan açılır.
    unlockWithoutKeyboard: () => {
      if (!keyboardOpenRef.current) unlockArea();
    },
    clear: () => {
      ink.clear();
      setValid(false);
    },
    read,
  };
}
