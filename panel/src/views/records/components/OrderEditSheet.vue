<script setup lang="ts">
/**
 * Sipariş düzenleme penceresi iskeleti (Web D3): başlık, alanlar (slot), pencere içi hata, Vazgeç / Kaydet.
 * Kapatma (X, Esc, dışarı tıklama, Vazgeç) hep `cancel` yayar: üst bileşen tutuşu bırakır. Girilenler hata
 * durumunda kaybolmaz (pencere açık kalır).
 */
const props = defineProps<{
  open: boolean
  title: string
  description?: string
  errorText: string | null
  busy: boolean
  canSave: boolean
}>()
const emit = defineEmits<{ cancel: []; save: [] }>()
const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)
// Sade görünümde pencere alttan açılır (dar ekranda yan pencereye düğmeler sığmaz).
const { isLight } = usePanelView()
</script>

<template>
  <Sheet :open="open" @update:open="(value) => !value && emit('cancel')">
    <SheetContent
      :side="isLight ? 'bottom' : 'right'"
      class="gap-0 p-0"
      :class="isLight && 'max-h-[90dvh] rounded-t-2xl'"
      @focus-outside="onFocusOutside"
      @pointer-down-outside="onPointerDownOutside"
    >
      <form class="flex h-full min-h-0 flex-col" @submit.prevent="emit('save')">
        <SheetHeader class="border-b p-6">
          <SheetTitle>{{ title }}</SheetTitle>
          <SheetDescription>{{ description ?? '' }}</SheetDescription>
        </SheetHeader>
        <div class="flex-1 space-y-4 overflow-y-auto p-6">
          <slot />
          <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
        </div>
        <SheetFooter
          class="flex-row items-center justify-between gap-2 border-t p-6"
          :class="isLight && 'flex-wrap p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]'"
        >
          <div><slot name="footer-start" /></div>
          <div class="ml-auto flex gap-2">
            <Button type="button" variant="outline" :disabled="busy" @click="emit('cancel')">
              {{ $t('records.order.money.common.cancel') }}
            </Button>
            <Button type="submit" :disabled="busy || !canSave">
              {{
                busy
                  ? $t('records.order.money.common.saving')
                  : $t('records.order.money.common.save')
              }}
            </Button>
          </div>
        </SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
</template>
