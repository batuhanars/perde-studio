<script setup lang="ts">
/** Alttan açılan pencere (kayıt ayrıntısı, kısa ayar formları). Kaydeden pencereler `OrderEditSheet` kullanır. */
defineProps<{ open: boolean; title: string; description?: string }>()
defineEmits<{ close: [] }>()
const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => false)
</script>

<template>
  <Sheet :open="open" @update:open="(value) => !value && $emit('close')">
    <SheetContent
      side="bottom"
      class="max-h-[85dvh] gap-0 rounded-t-2xl p-0"
      @focus-outside="onFocusOutside"
      @pointer-down-outside="onPointerDownOutside"
    >
      <SheetHeader class="border-b p-4 pr-14">
        <SheetTitle class="break-words">{{ title }}</SheetTitle>
        <SheetDescription :class="description ? 'break-words' : 'sr-only'">
          {{ description ?? title }}
        </SheetDescription>
      </SheetHeader>
      <div class="space-y-4 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <slot />
      </div>
    </SheetContent>
  </Sheet>
</template>
