<script setup lang="ts">
import { UserPlus } from 'lucide-vue-next'
import {
  CALENDAR_ENTRY_KINDS,
  ENTRY_NOTE_MAX,
  ENTRY_TITLE_MAX,
  isAppointment,
  type CalendarEntry,
} from '@shared/domain/calendarEntry'
import { installationEntryTime, installationOtherTitle } from '@shared/domain/installation'
import type { Customer } from '@shared/domain/customer'
import CustomerPicker from '@/views/calendar/components/CustomerPicker.vue'
import InstallationJobs from '@/views/calendar/components/InstallationJobs.vue'
import CustomerFormSheet from '@/views/records/components/CustomerFormSheet.vue'
import BottomSheet from './BottomSheet.vue'

/**
 * Telefonda yalnız randevu eklenir ve düzenlenir (ölçü, montaj); ürün gelişi ve diğer tam panelden girilir.
 * "Diğer" yalnız açık işi olmayan montajda çıkar (TM1).
 */
const props = defineProps<{
  open: boolean
  /** `null`: yeni randevu. */
  entry: CalendarEntry | null
  day: string
  customers: readonly Customer[]
}>()
const emit = defineEmits<{ close: []; saved: [day: string] }>()
const { canWrite } = useOwnerWrite()
const companyData = useCompanyData()

const { form, clean, note, time, timeTouched, saving, busy, errorText, submit } =
  useCalendarEntryEditor({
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

// Yeni montaj takvim kaydı olmaz: işin montaj günü yazılır.
const installing = computed(() => props.entry === null && form.value.kind === 'install')
const installation = useTemplateRef<InstanceType<typeof InstallationJobs>>('installation')
/** Kayıtlı ölçü "Montaj"a çevrilemez. */
const kinds = computed(() =>
  CALENDAR_ENTRY_KINDS.filter(
    (kind) =>
      (kind === 'other' && form.value.kind === 'other') ||
      (isAppointment(kind) &&
        (kind !== 'install' || props.entry === null || props.entry.kind === 'install')),
  ),
)
const title = computed({
  get: () => form.value.title ?? '',
  set: (value) => (form.value.title = value),
})
const saveDisabled = computed(
  () =>
    !canWrite.value ||
    (installing.value ? !installation.value?.canSave : clean.value === null || busy.value),
)

/** Montajda dokunulmamış saat alanı seçili işin saatini gösterir. */
const entryTime = computed({
  get: () =>
    installing.value
      ? (installationEntryTime(
          form.value.time,
          timeTouched.value,
          installation.value?.selected ?? null,
        ) ?? '')
      : time.value,
  set: (value) => (time.value = value),
})

function addAsOther(customerName: string): void {
  form.value = {
    ...form.value,
    kind: 'other',
    title: installationOtherTitle(customerName),
    customerId: null,
  }
}

async function onSubmit(): Promise<void> {
  if (!installing.value) return submit()
  if (!canWrite.value) return
  if (!(await installation.value?.save(form.value.day, entryTime.value || null))) return
  emit('saved', form.value.day)
  emit('close')
}
</script>

<template>
  <BottomSheet
    :open="open"
    :title="$t(entry ? 'calendar.form.editTitle' : 'light.entry.add')"
    @close="emit('close')"
  >
    <form class="space-y-4" @submit.prevent="onSubmit">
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
      <div v-if="form.kind === 'other'" class="space-y-1.5">
        <Label for="light-entry-title">{{ $t('calendar.form.title') }}</Label>
        <Input
          id="light-entry-title"
          v-model="title"
          class="h-11"
          :maxlength="ENTRY_TITLE_MAX"
          autocomplete="off"
        />
      </div>
      <div v-else class="space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <Label for="light-entry-customer">{{ $t('calendar.form.customer') }}</Label>
          <Button
            v-if="!installing"
            type="button"
            variant="ghost"
            class="h-11"
            @click="customerFormOpen = true"
          >
            <UserPlus aria-hidden="true" />{{ $t('calendar.form.newCustomer') }}
          </Button>
        </div>
        <CustomerPicker
          id="light-entry-customer"
          v-model="form.customerId"
          :customers="customers"
        />
      </div>
      <InstallationJobs
        v-if="installing"
        ref="installation"
        :state="companyData.data.value"
        :customer-id="form.customerId"
        @add-as-other="addAsOther"
      />
      <div class="space-y-1.5">
        <Label for="light-entry-day">{{ $t('calendar.form.day') }}</Label>
        <DatePicker id="light-entry-day" v-model="form.day" class="h-11" />
      </div>
      <div class="space-y-1.5">
        <Label for="light-entry-time">{{ $t('calendar.form.time') }}</Label>
        <TimePicker id="light-entry-time" v-model="entryTime" clearable class="h-11" />
      </div>
      <div v-if="!installing" class="space-y-1.5">
        <Label for="light-entry-note">{{ $t('calendar.form.note') }}</Label>
        <TextArea
          id="light-entry-note"
          v-model="note"
          rows="3"
          :placeholder="$t('examples.note')"
          :maxlength="ENTRY_NOTE_MAX"
        />
      </div>
      <AlertMessage v-if="errorText && !installing" variant="error">{{ errorText }}</AlertMessage>
      <Button type="submit" class="h-12 w-full" :disabled="saveDisabled">
        {{ $t(saving ? 'calendar.form.saving' : 'calendar.form.save') }}
      </Button>
    </form>
    <CustomerFormSheet v-model:open="customerFormOpen" @saved="form.customerId = $event" />
  </BottomSheet>
</template>
