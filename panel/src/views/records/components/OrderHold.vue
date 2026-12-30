<script setup lang="ts">
import { canCompleteJob } from '@shared/domain/jobPage'
import {
  HOLD_NOTE_MAX,
  HOLD_NOTE_PLACEHOLDER,
  heldOrder,
  holdNoteSet,
  isOrderOnHold,
  ON_HOLD_LABEL,
  resumedOrder,
  type Order,
} from '@shared/domain/order'
import type { PersistedState } from '@shared/persistence/buildState'

/**
 * Beklemede (BO §1): bekleyen işte not şeridi + "Devam Et" / "Notu Değiştir", değilse "Beklemeye Al". `strip` şeridi,
 * `button` düğmeyi çizer; ekran ikisini ayrı yere koyar. Yazım `useOrderEdit` ile (tutuş ve salt okunur kuralı aynı).
 */
const props = defineProps<{ order: Order; state: PersistedState; part: 'strip' | 'button' }>()

const edit = useOrderEdit(() => props.order)
const isWritable = useOrderWritable()
const { t } = useI18n()

const held = computed(() => isOrderOnHold(props.order))
const canAct = computed(
  () =>
    isWritable(props.order) &&
    canCompleteJob(
      props.order,
      props.state.customers.some((c) => c.id === props.order.customerId && c.archivedAt !== null),
    ),
)
const disabled = computed(() => edit.lockedByOther.value || edit.busy.value)
const visible = computed(() => (props.part === 'strip' ? held.value : !held.value && canAct.value))

const open = ref(false)
const note = ref('')
// Pencerenin türü açılışta sabitlenir: kayıt sırasında başlık değişmesin.
const editing = ref(false)

async function openDialog(): Promise<void> {
  if (!(await edit.begin())) return
  note.value = props.order.onHoldNote ?? ''
  editing.value = held.value
  open.value = true
}

async function close(): Promise<void> {
  open.value = false
  await edit.cancel()
}

async function save(): Promise<void> {
  const next = editing.value
    ? holdNoteSet(props.order, note.value)
    : heldOrder(props.order, new Date().toISOString(), note.value)
  const message = t(editing.value ? 'feedback.holdNoteSaved' : 'feedback.orderHeld')
  if (await edit.save(next, message)) open.value = false
}

async function resume(): Promise<void> {
  await edit.quick(resumedOrder(props.order), t('feedback.orderResumed'))
}
</script>

<template>
  <div
    v-if="visible && part === 'strip'"
    class="border-plise-fg bg-plise-bg text-plise-fg flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2 text-sm font-semibold"
    data-testid="hold-strip"
  >
    <p class="min-w-0 break-words">
      {{ ON_HOLD_LABEL }}{{ order.onHoldNote ? `: ${order.onHoldNote}` : '' }}
    </p>
    <div v-if="canAct" class="flex flex-wrap gap-2 max-sm:[&>button]:min-h-11">
      <Button size="sm" variant="outline" :disabled="disabled" @click="openDialog">
        {{ $t('records.order.onHold.editNote') }}
      </Button>
      <Button size="sm" :disabled="disabled" @click="resume">
        {{ $t('records.order.onHold.resume') }}
      </Button>
    </div>
  </div>
  <Button v-else-if="visible" size="sm" variant="outline" :disabled="disabled" @click="openDialog">
    {{ $t('records.order.onHold.button') }}
  </Button>

  <AlertDialog :open="open" @update:open="$event || close()">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ editing ? $t('records.order.onHold.editNote') : $t('records.order.onHold.button') }}
        </AlertDialogTitle>
        <AlertDialogDescription>{{ $t('records.order.onHold.body') }}</AlertDialogDescription>
      </AlertDialogHeader>
      <form id="hold-form" class="space-y-1.5" @submit.prevent="save">
        <Label for="hold-note">{{ $t('records.order.onHold.note') }}</Label>
        <Input
          id="hold-note"
          v-model="note"
          :maxlength="HOLD_NOTE_MAX"
          :placeholder="HOLD_NOTE_PLACEHOLDER"
          autocomplete="off"
          class="h-11"
        />
      </form>
      <p v-if="edit.errorText.value" class="text-destructive text-sm" role="alert">
        {{ edit.errorText.value }}
      </p>
      <AlertDialogFooter>
        <Button variant="outline" :disabled="edit.busy.value" @click="close">
          {{ $t('records.order.money.common.cancel') }}
        </Button>
        <Button type="submit" form="hold-form" :disabled="edit.busy.value">
          {{ editing ? $t('records.order.money.common.save') : $t('records.order.onHold.button') }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
