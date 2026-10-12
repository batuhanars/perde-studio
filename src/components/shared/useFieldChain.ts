import { useRef } from 'react';
import type { TextInput, TextInputProps } from 'react-native';

type ChainProps = Pick<TextInputProps, 'returnKeyType' | 'submitBehavior' | 'onSubmitEditing'> & {
  ref: (node: TextInput | null) => void;
};

/**
 * Form alanlarını sıraya bağlar (Form İleri I1): dönüş tuşu sonraki alana
 * odaklanır ve klavye kapanmaz; son alanda "Tamam" klavyeyi kapatır, KAYDETMEZ
 * (Kaydet ayrı düğme). Çip gibi metin olmayan alanlar zincire girmez; çağıran
 * yalnız metin alanlarını sırayla `field(0)`, `field(1)` ... diye yayar.
 *
 * Her alana `{...chain.field(i)}` yayılır; `count` toplam metin alanı sayısıdır.
 * Odaklanan alanın görünür kaydırılması `FormModal`da tek yerde yapılır.
 */
export function useFieldChain(count: number) {
  const inputs = useRef<(TextInput | null)[]>([]);

  function field(index: number): ChainProps {
    const isLast = index === count - 1;
    return {
      ref: (node) => {
        inputs.current[index] = node;
      },
      returnKeyType: isLast ? 'done' : 'next',
      // 'submit': onSubmitEditing çalışır ama alan blur olmaz; odağı biz taşırız.
      // Son alan 'blurAndSubmit': klavye kapanır.
      submitBehavior: isLast ? 'blurAndSubmit' : 'submit',
      onSubmitEditing: isLast ? undefined : () => inputs.current[index + 1]?.focus(),
    };
  }

  return { field };
}
