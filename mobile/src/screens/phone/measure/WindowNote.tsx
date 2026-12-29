import { useEffect, useRef, useState } from 'react';
import { AppState, TextInput } from 'react-native';

import { placeholder } from '../../../lib/placeholder';
import { useMeasurementStore } from '../../../store/measurementStore';
import { useInlineTextEdit } from '../../measurement/hooks/useInlineTextEdit';

interface WindowNoteProps {
  windowId: string;
  /** Verilirse not pencerenin değil bu ürünündür. */
  layerId?: string;
  note: string | null;
  readOnly: boolean;
  /** Tuş takımındaki "Not": alan odaklanır. */
  focusRequested?: boolean;
  onFocusHandled?: () => void;
  onFocus: () => void;
}

/** Pencere ya da ürün notu. Yazılan, alandan çıkınca, ekrandan ayrılınca ve uygulama arkaya alınınca kaydedilir. */
export function WindowNote({ windowId, layerId, note, readOnly, focusRequested = false, onFocusHandled, onFocus }: WindowNoteProps) {
  const label = layerId === undefined ? 'Pencere notu' : 'Ürün notu';
  const [draft, setDraft] = useState(note ?? '');
  const draftRef = useRef(draft);
  // Yalnız usta yazdıysa kaydedilir: eşitlemeyle gelen notun üstüne eski taslak yazılmaz.
  const dirty = useRef(false);
  const { inputRef } = useInlineTextEdit({ editing: !readOnly });

  function commit() {
    if (!dirty.current) return;
    dirty.current = false;
    const target = layerId === undefined ? ({ kind: 'window' } as const) : ({ kind: 'product', layerId } as const);
    useMeasurementStore.getState().setNote(windowId, target, draftRef.current);
  }

  useEffect(() => {
    if (!dirty.current) setDraft(note ?? '');
  }, [note]);

  useEffect(() => {
    if (!focusRequested) return;
    inputRef.current?.focus();
    onFocusHandled?.();
  }, [focusRequested, inputRef, onFocusHandled]);

  const commitRef = useRef(commit);
  commitRef.current = commit;
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') commitRef.current();
    });
    return () => {
      subscription.remove();
      commitRef.current();
    };
  }, []);

  return (
    <TextInput
      ref={inputRef}
      allowFontScaling={false}
      value={draft}
      onChangeText={(text) => {
        dirty.current = true;
        draftRef.current = text;
        setDraft(text);
      }}
      onFocus={onFocus}
      onBlur={commit}
      editable={!readOnly}
      multiline
      textAlignVertical="top"
      {...placeholder(label)}
      accessibilityLabel={label}
      className="rounded-xl border border-line-soft bg-white px-3 py-2.5 font-sans text-[15px] text-text"
      style={{ minHeight: 52 }}
    />
  );
}
