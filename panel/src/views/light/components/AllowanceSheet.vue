<script setup lang="ts">
import type { ShopSettings } from '@shared/domain/catalog'
import BottomSheet from './BottomSheet.vue'

/** "Kumaş Payı" penceresi (ayar sayfası ve ölçüdeki fiyat bölümü). `0` geçerli paydır; boş = girilmedi. */
const props = defineProps<{ settings: ShopSettings }>()
const emit = defineEmits<{ close: []; saved: [] }>()

const { draft, invalid, errorText, pending, commit } = useNumberSetting({
  settingKey: 'fabricAllowanceCm',
  get settings() {
    return props.settings
  },
})

async function save(): Promise<void> {
  if (!(await commit())) return
  emit('saved')
  emit('close')
}
</script>

<template>
  <BottomSheet open :title="$t('light.settings.allowance.title')" @close="emit('close')">
    <form class="space-y-3" @submit.prevent="save">
      <div class="space-y-1.5">
        <Label for="allowance-cm">{{ $t('light.settings.allowance.label') }}</Label>
        <Input
          id="allowance-cm"
          v-model="draft"
          class="h-12"
          inputmode="decimal"
          autocomplete="off"
          :aria-invalid="invalid"
          @input="invalid = false"
        />
        <p class="text-muted-foreground text-sm">{{ $t('light.settings.allowance.note') }}</p>
      </div>
      <p v-if="invalid" class="text-destructive text-sm font-medium">
        {{ $t('settings.allowance.allowanceInvalid') }}
      </p>
      <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
      <Button type="submit" class="h-12 w-full" :disabled="pending">
        {{ pending ? $t('settings.allowance.saving') : $t('light.settings.save') }}
      </Button>
    </form>
  </BottomSheet>
</template>
