import { useEffect, useRef, useState } from 'react';
import { AppState, TextInput } from 'react-native';

import { useMeasurementStore } from '../../../store/measurementStore';
import { useInlineTextEdit } from '../../measurement/hooks/useInlineTextEdit';

interface WindowNoteProps {
  windowId: string;
  note: string | null;
  readOnly: boolean;
  /** Tuş takımındaki "Not": alan odaklanır. */
  focusRequested: boolean;
  onFocusHandled: () => void;
  onFocus: () => void;
}

/** Pencere notu. Yazılan, alandan çıkınca, ekrandan ayrılınca ve uygulama arkaya alınınca kaydedilir. */
export function WindowNote({ windowId, note, readOnly, focusRequested, onFocusHandled, onFocus }: WindowNoteProps) {
  const [draft, setDraft] = useState(note ?? '');
  const draftRef = useRef(draft);
  // Yalnız usta yazdıysa kaydedilir: eşitlemeyle gelen notun üstüne eski taslak yazılmaz.
  const dirty = useRef(false);
  const { inputRef } = useInlineTextEdit({ editing: !readOnly });

  function commit() {
    if (!dirty.current) return;
    dirty.current = false;
    useMeasurementStore.getState().setNote(windowId, { kind: 'window' }, draftRef.current);
  }

  useEffect(() => {
    if (!dirty.current) setDraft(note ?? '');
  }, [note]);

  useEffect(() => {
    if (!focusRequested) return;
    inputRef.current?.focus();
    onFocusHandled();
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
      placeholder="Pencere notu"
      accessibilityLabel="Pencere notu"
      className="rounded-xl border border-line-soft bg-white px-3 py-2.5 font-sans text-[15px] text-text"
      style={{ minHeight: 52 }}
    />
  );
}
