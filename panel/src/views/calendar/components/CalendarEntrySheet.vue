<script setup lang="ts">
import { MapPin, Phone, UserPlus } from 'lucide-vue-next'
import type { Brand } from '@shared/domain/brand'
import {
  CALENDAR_ENTRY_KINDS,
  ENTRY_NOTE_MAX,
  ENTRY_TITLE_MAX,
  isAppointment,
  type CalendarEntry,
} from '@shared/domain/calendarEntry'
import { installationEntryTime, installationOtherTitle } from '@shared/domain/installation'
import type { PersistedState } from '@shared/persistence/buildState'
import { isArchived, type Customer } from '@shared/domain/customer'
import { notifyError, notifySuccess } from '@/lib/notify'
import CustomerFormSheet from '@/views/records/components/CustomerFormSheet.vue'
import { ITEM_STYLE } from '../calendarItems'
import CustomerPicker from './CustomerPicker.vue'
import InstallationJobs from './InstallationJobs.vue'

/** Takvim kaydı ekle / düzenle. `entry` verilirse düzenleme; salt okunur hesapta alanlar pasif. */
const props = defineProps<{
  open: boolean
  entry: CalendarEntry | null
  /** Yeni kaydın günü. */
  day: string
  customers: readonly Customer[]
  brands: readonly Brand[]
  writable: boolean
  /** Montaj işe yazılır: işler buradan seçilir. */
  state: PersistedState
}>()
const emit = defineEmits<{ 'update:open': [value: boolean] }>()
const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)

const NO_BRAND = '__none__'

const { t } = useI18n()
const router = useRouter()
const createOrder = useCreateOrder()
const { writeErrorText } = useWriteError()

const {
  form,
  clean,
  title,
  note,
  time,
  timeTouched,
  saving,
  busy,
  errorText,
  submit,
  toggleDone,
  deleteEntry,
} = useCalendarEntryEditor({
  open: () => props.open,
  entry: () => props.entry,
  day: () => props.day,
  writable: () => props.writable,
  blocked: () => createOrder.isPending.value,
  onDone: () => emit('update:open', false),
})

const customer = computed(() => props.customers.find((c) => c.id === form.value.customerId) ?? null)
const activeBrands = computed(() =>
  props.brands
    .filter((brand) => !isArchived(brand) || brand.id === form.value.brandId)
    .sort((a, b) => a.name.localeCompare(b.name, 'tr')),
)
const brandChoice = computed({
  get: () => form.value.brandId ?? NO_BRAND,
  set: (value) => (form.value.brandId = value === NO_BRAND ? null : value),
})

async function openJob(): Promise<void> {
  if (!customer.value || busy.value) return
  try {
    const orderId = await createOrder.mutateAsync(customer.value.id)
    notifySuccess(t('feedback.orderAdded'))
    await router.push({ name: 'order-measure', params: { id: orderId } })
  } catch (error) {
    notifyError(writeErrorText(error))
  }
}

const customerFormOpen = ref(false)

// Yeni montaj takvim kaydı olmaz: işin montaj günü yazılır (TM1).
const installing = computed(() => props.entry === null && form.value.kind === 'install')
const installation = useTemplateRef<InstanceType<typeof InstallationJobs>>('installation')
/** Kayıtlı başka tür "Montaj"a çevrilemez. */
const kinds = computed(() =>
  CALENDAR_ENTRY_KINDS.filter(
    (kind) => kind !== 'install' || props.entry === null || props.entry.kind === 'install',
  ),
)
const saveDisabled = computed(() =>
  installing.value ? !installation.value?.canSave : clean.value === null || busy.value,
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
  if (!props.writable) return
  if (await installation.value?.save(form.value.day, entryTime.value || null))
    emit('update:open', false)
}
</script>

<template>
  <Sheet :open="open" @update:open="(value) => emit('update:open', value)">
    <SheetContent
      side="right"
      class="gap-0 p-0"
      @focus-outside="onFocusOutside"
      @pointer-down-outside="onPointerDownOutside"
    >
      <form class="flex h-full flex-col" @submit.prevent="onSubmit">
        <SheetHeader class="border-b p-6">
          <SheetTitle>
            {{ $t(entry ? 'calendar.form.editTitle' : 'calendar.form.newTitle') }}
          </SheetTitle>
          <SheetDescription>{{ $t('calendar.form.description') }}</SheetDescription>
        </SheetHeader>

        <fieldset :disabled="!writable" class="flex-1 space-y-4 overflow-y-auto p-6">
          <div class="space-y-1.5">
            <p id="entry-kind" class="text-sm font-medium">{{ $t('calendar.form.kind') }}</p>
            <div class="grid grid-cols-2 gap-2" role="group" aria-labelledby="entry-kind">
              <Button
                v-for="kind in kinds"
                :key="kind"
                type="button"
                size="sm"
                :variant="form.kind === kind ? 'default' : 'outline'"
                :aria-pressed="form.kind === kind"
                @click="form.kind = kind"
              >
                <component :is="ITEM_STYLE[kind].icon" aria-hidden="true" />
                {{ $t(`calendar.type.${kind}`) }}
              </Button>
            </div>
          </div>

          <template v-if="isAppointment(form.kind)">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <Label for="entry-customer">{{ $t('calendar.form.customer') }}</Label>
                <Button
                  v-if="writable && !installing"
                  type="button"
                  size="sm"
                  variant="ghost"
                  @click="customerFormOpen = true"
                >
                  <UserPlus aria-hidden="true" />{{ $t('calendar.form.newCustomer') }}
                </Button>
              </div>
              <CustomerPicker
                id="entry-customer"
                v-model="form.customerId"
                :customers="customers"
              />
            </div>
            <div
              v-if="customer && !installing"
              class="bg-muted/50 space-y-2 rounded-lg border p-3 text-sm"
            >
              <p class="flex items-center gap-2">
                <Phone class="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                <a v-if="customer.phone" :href="`tel:${customer.phone}`" class="hover:underline">
                  {{ customer.phone }}
                </a>
                <span v-else class="text-muted-foreground">{{ $t('calendar.form.noPhone') }}</span>
              </p>
              <p class="flex items-start gap-2">
                <MapPin class="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span class="min-w-0 wrap-break-word">
                  {{ customer.address || $t('calendar.form.noAddress') }}
                </span>
              </p>
              <div v-if="entry" class="flex flex-wrap gap-2 pt-1">
                <Button size="sm" variant="outline" as-child>
                  <RouterLink :to="{ name: 'customer', params: { id: customer.id } }">
                    {{ $t('calendar.form.openCustomer') }}
                  </RouterLink>
                </Button>
                <Button
                  v-if="writable"
                  type="button"
                  size="sm"
                  variant="outline"
                  :disabled="busy"
                  @click="openJob"
                >
                  {{
                    $t(
                      createOrder.isPending.value
                        ? 'calendar.form.openingJob'
                        : 'calendar.form.openJob',
                    )
                  }}
                </Button>
              </div>
            </div>
          </template>

          <InstallationJobs
            v-if="installing"
            ref="installation"
            :state="state"
            :customer-id="form.customerId"
            @add-as-other="addAsOther"
          />

          <div class="grid gap-3 sm:grid-cols-2">
            <div class="min-w-0 space-y-1.5">
              <Label for="entry-day">{{ $t('calendar.form.day') }}</Label>
              <DatePicker id="entry-day" v-model="form.day" />
            </div>
            <div class="min-w-0 space-y-1.5">
              <Label for="entry-time">{{ $t('calendar.form.time') }}</Label>
              <TimePicker id="entry-time" v-model="entryTime" clearable />
            </div>
          </div>

          <div v-if="form.kind === 'arrival'" class="space-y-1.5">
            <Label for="entry-brand">{{ $t('calendar.form.brand') }}</Label>
            <Select v-model="brandChoice" :disabled="!writable">
              <SelectTrigger id="entry-brand" class="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem :value="NO_BRAND">{{ $t('calendar.form.noBrand') }}</SelectItem>
                <SelectItem v-for="brand in activeBrands" :key="brand.id" :value="brand.id">
                  {{ brand.name }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div v-if="!isAppointment(form.kind)" class="space-y-1.5">
            <Label for="entry-title">
              {{
                $t(form.kind === 'arrival' ? 'calendar.form.arrivalTitle' : 'calendar.form.title')
              }}
            </Label>
            <Input
              id="entry-title"
              v-model="title"
              :maxlength="ENTRY_TITLE_MAX"
              autocomplete="off"
              :placeholder="
                form.kind === 'arrival'
                  ? $t('calendar.form.arrivalPlaceholder')
                  : $t('examples.entryTitle')
              "
            />
          </div>

          <div v-if="!installing" class="space-y-1.5">
            <Label for="entry-note">{{ $t('calendar.form.note') }}</Label>
            <TextArea
              id="entry-note"
              :placeholder="$t('examples.note')"
              v-model="note"
              rows="3"
              :maxlength="ENTRY_NOTE_MAX"
            />
          </div>

          <div v-if="entry && writable" class="flex flex-wrap gap-2 border-t pt-4">
            <Button type="button" variant="outline" size="sm" :disabled="busy" @click="toggleDone">
              {{ $t(entry.doneAt ? 'calendar.form.markUndone' : 'calendar.form.markDone') }}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="text-destructive hover:text-destructive"
              :disabled="busy"
              @click="deleteEntry"
            >
              {{ $t('calendar.form.delete') }}
            </Button>
          </div>
          <AlertMessage v-if="errorText && !installing" variant="error">{{
            errorText
          }}</AlertMessage>
        </fieldset>

        <SheetFooter class="flex-row justify-end gap-2 border-t p-6">
          <Button type="button" variant="outline" @click="emit('update:open', false)">
            {{ $t('calendar.form.cancel') }}
          </Button>
          <Button v-if="writable" type="submit" :disabled="saveDisabled">
            {{ $t(saving ? 'calendar.form.saving' : 'calendar.form.save') }}
          </Button>
        </SheetFooter>
      </form>
      <CustomerFormSheet v-model:open="customerFormOpen" @saved="form.customerId = $event" />
    </SheetContent>
  </Sheet>
</template>
