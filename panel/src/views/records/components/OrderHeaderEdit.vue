<script setup lang="ts">
import { Pencil } from 'lucide-vue-next'
import type { Order } from '@shared/domain/order'

/**
 * Sipariş başlığı düzenleme (Web D2 §4d): teslim tarihi + not. Düzenle → tutuş alınır → form → Kaydet (yaz + tutuşu
 * bırak) / Vazgeç (bırak). Tutuş başkasındaysa düğme pasif (satırı `OrderEditHold` gösterir). Kilitli siparişte not
 * değiştirilemez (tabletle aynı kural), teslim tarihi değişir. Model no yok.
 */
const props = defineProps<{ order: Order }>()

const {
  editing,
  deliveryDate,
  note,
  lockedByOther,
  cancelled,
  noteLocked,
  busy,
  saving,
  errorText,
  start,
  cancel,
  save,
} = useOrderHeaderEdit(() => props.order)
const isWritable = useOrderWritable()
</script>

<template>
  <div class="space-y-3 empty:hidden">
    <div
      v-if="!editing || !isWritable(order)"
      class="flex flex-wrap items-center gap-3 empty:hidden"
    >
      <Button
        v-if="isWritable(order)"
        variant="outline"
        size="sm"
        :disabled="lockedByOther || busy"
        @click="start"
      >
        <Pencil aria-hidden="true" />{{ $t('records.order.edit.button') }}
      </Button>
      <slot />
      <p v-if="errorText" class="text-destructive text-sm" role="alert">{{ errorText }}</p>
    </div>

    <form v-else class="bg-muted/50 space-y-4 rounded-lg border p-4" @submit.prevent="save">
      <div class="grid gap-4 sm:grid-cols-[14rem_1fr]">
        <div class="space-y-1.5">
          <Label for="order-delivery">{{ $t('records.order.deliveryDate') }}</Label>
          <DatePicker id="order-delivery" v-model="deliveryDate" clearable />
        </div>
        <div class="space-y-1.5">
          <Label for="order-note">{{ $t('records.order.note') }}</Label>
          <textarea
            id="order-note"
            :placeholder="$t('examples.note')"
            v-model="note"
            rows="3"
            :disabled="noteLocked"
            class="border-input dark:bg-input/30 focus-visible:border-primary focus-visible:ring-ring w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs outline-none focus-visible:ring-3 disabled:opacity-60 md:text-sm"
          />
          <p v-if="noteLocked" class="text-muted-foreground text-xs">
            {{
              cancelled
                ? $t('records.order.edit.noteCancelled')
                : $t('records.order.edit.noteLocked')
            }}
          </p>
        </div>
      </div>
      <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
      <div class="flex justify-end gap-2">
        <Button type="button" variant="outline" :disabled="busy" @click="cancel">
          {{ $t('records.order.edit.cancel') }}
        </Button>
        <Button type="submit" :disabled="busy">
          {{ saving ? $t('records.order.edit.saving') : $t('records.order.edit.save') }}
        </Button>
      </div>
    </form>
  </div>
</template>
