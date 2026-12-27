/**
 * Seçili sekme adres çubuğunda (`?tab=`): yenileyince ve geri dönünce aynı sekme açılır. İlk değer varsayılandır ve
 * adrese yazılmaz; bilinmeyen değer varsayılana düşer.
 */
export function useQueryTab<const T extends string>(values: readonly [T, ...T[]], key = 'tab') {
  const route = useRoute()
  const router = useRouter()
  return computed<T>({
    get: () => values.find((value) => value === route.query[key]) ?? values[0],
    set: (value) =>
      void router.replace({
        query: { ...route.query, [key]: value === values[0] ? undefined : value },
      }),
  })
}
