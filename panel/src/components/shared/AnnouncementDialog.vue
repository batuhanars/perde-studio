<script setup lang="ts">
import type { AppNotification } from '@/types/api'

/** Duyuru bildiriminin tam metni; `item` `null` ise kapalı. */
defineProps<{ item: AppNotification | null }>()
defineEmits<{ close: [] }>()
</script>

<template>
  <AlertDialog :open="item !== null" @update:open="(value: boolean) => !value && $emit('close')">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle class="break-words">{{ item?.title }}</AlertDialogTitle>
        <AlertDialogDescription
          class="text-foreground max-h-[50vh] overflow-y-auto text-left break-words whitespace-pre-wrap"
        >
          {{ item?.body }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogAction>{{ $t('notifications.close') }}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
