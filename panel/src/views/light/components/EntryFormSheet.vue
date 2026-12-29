<script setup lang="ts">
import { UserPlus } from 'lucide-vue-next'
import {
  CALENDAR_ENTRY_KINDS,
  ENTRY_NOTE_MAX,
  isAppointment,
  type CalendarEntry,
} from '@shared/domain/calendarEntry'
import type { Customer } from '@shared/domain/customer'
import CustomerPicker from '@/views/calendar/components/CustomerPicker.vue'
import CustomerFormSheet from '@/views/records/components/CustomerFormSheet.vue'
import BottomSheet from './BottomSheet.vue'

/** Telefonda yalnız randevu eklenir ve düzenlenir (ölçü, montaj); ürün gelişi ve diğer tam panelden girilir. */
const props = defineProps<{
  open: boolean
  /** `null`: yeni randevu. */
  entry: CalendarEntry | null
  day: string
  customers: readonly Customer[]
}>()
const emit = defineEmits<{ close: []; saved: [day: string] }>()
const { canWrite } = useOwnerWrite()
const kinds = CALENDAR_ENTRY_KINDS.filter(isAppointment)

const { form, clean, note, time, saving, busy, errorText, submit } = useCalendarEntryEditor({
  open: () => props.open,
  entry: () => props.entry,
  day: () => props.day,
  writable: () => canWrite.value,
  onDone: () => {
    emit('saved', form.value.day)
    emit('close')
  },
})

const customerFormOpen = ref(false)
</script>

<template>
  <BottomSheet
    :open="open"
    :title="$t(entry ? 'calendar.form.editTitle' : 'light.entry.add')"
    @close="emit('close')"
  >
    <form class="space-y-4" @submit.prevent="submit">
      <div class="space-y-1.5">
        <p id="light-entry-kind" class="text-sm font-medium">{{ $t('calendar.form.kind') }}</p>
        <div class="grid grid-cols-2 gap-2" role="group" aria-labelledby="light-entry-kind">
          <Button
            v-for="kind in kinds"
            :key="kind"
            type="button"
            class="h-11"
            :variant="form.kind === kind ? 'default' : 'outline'"
            :aria-pressed="form.kind === kind"
            @click="form.kind = kind"
          >
            {{ $t(`calendar.type.${kind}`) }}
          </Button>
        </div>
      </div>
      <div class="space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <Label for="light-entry-customer">{{ $t('calendar.form.customer') }}</Label>
          <Button type="button" variant="ghost" class="h-11" @click="customerFormOpen = true">
            <UserPlus aria-hidden="true" />{{ $t('calendar.form.newCustomer') }}
          </Button>
        </div>
        <CustomerPicker
          id="light-entry-customer"
          v-model="form.customerId"
          :customers="customers"
        />
      </div>
      <div class="space-y-1.5">
        <Label for="light-entry-day">{{ $t('calendar.form.day') }}</Label>
        <Input id="light-entry-day" v-model="form.day" type="date" class="h-11" />
      </div>
      <div class="space-y-1.5">
        <Label for="light-entry-time">{{ $t('calendar.form.time') }}</Label>
        <Input id="light-entry-time" v-model="time" type="time" class="h-11" />
      </div>
      <div class="space-y-1.5">
        <Label for="light-entry-note">{{ $t('calendar.form.note') }}</Label>
        <TextArea
          id="light-entry-note"
          v-model="note"
          rows="3"
          :placeholder="$t('examples.note')"
          :maxlength="ENTRY_NOTE_MAX"
        />
      </div>
      <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
      <Button type="submit" class="h-12 w-full" :disabled="clean === null || busy || !canWrite">
        {{ $t(saving ? 'calendar.form.saving' : 'calendar.form.save') }}
      </Button>
    </form>
    <CustomerFormSheet v-model:open="customerFormOpen" @saved="form.customerId = $event" />
  </BottomSheet>
</template>
