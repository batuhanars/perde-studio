import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { AppState } from 'react-native';

/** Ekran açılınca ve uygulama öne gelince çalışır; `run` `useCallback`li olmalı. */
export function useOnFocusAndResume(run: () => void): void {
  useFocusEffect(
    useCallback(() => {
      run();
      const subscription = AppState.addEventListener('change', (next) => {
        if (next === 'active') run();
      });
      return () => subscription.remove();
    }, [run])
  );
}
