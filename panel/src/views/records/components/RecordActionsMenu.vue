<script setup lang="ts">
import { EllipsisVertical } from 'lucide-vue-next'

/**
 * Kayıt işlemleri menüsü (Web D9): aktif kayıtta Arşivle · Sil, arşivli kayıtta Arşivden Çıkar · Sil. Menü yalnız
 * yazma yetkisi olan yönetici için çizilir (çağıran `v-if` ile kapatır); tıklama satır bağlantısına geçmez.
 */
defineProps<{ archived: boolean; label: string; disabled?: boolean }>()
defineEmits<{ archive: []; restore: []; remove: [] }>()
</script>

<template>
  <span @click.stop>
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button variant="ghost" size="icon" :disabled="disabled" :aria-label="label">
          <EllipsisVertical class="size-[18px]" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem v-if="archived" @select="$emit('restore')">
          {{ $t('records.actions.restore') }}
        </DropdownMenuItem>
        <DropdownMenuItem v-else @select="$emit('archive')">
          {{ $t('records.actions.archive') }}
        </DropdownMenuItem>
        <DropdownMenuItem class="text-destructive" @select="$emit('remove')">
          {{ $t('records.actions.remove') }}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </span>
</template>
