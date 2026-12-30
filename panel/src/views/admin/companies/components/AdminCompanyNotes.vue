<script setup lang="ts">
import { BellRing, Check, Pencil, Trash2, Undo2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import type { CompanyNote } from '@/types/followup'
import { istanbulToday } from '@/lib/dates'
import { formatDate, formatDateTime } from '@/lib/format'

/** Görüşme notları: yalnız sistem yöneticisi görür. İsteğe bağlı hatırlatma günü Genel Bakış'a düşer. */
const MAX_LENGTH = 1000

const props = defineProps<{ companyId: string }>()

const { t } = useI18n()
const { confirm } = useConfirm()
const { messageFor } = useErrorMessage()
const notes = useCompanyNotes(toRef(props, 'companyId'))
const writes = useNoteWrites()

const editing = ref<CompanyNote | null>(null)
const body = ref('')
const remindOn = ref('')
const today = istanbulToday()

function reset(): void {
  editing.value = null
  body.value = ''
  remindOn.value = ''
}
watch(() => props.companyId, reset)

function edit(note: CompanyNote): void {
  editing.value = note
  body.value = note.body
  remindOn.value = note.remindOn ?? ''
  document.getElementById('note-body')?.focus()
}

async function run(action: () => Promise<unknown>, done: string): Promise<boolean> {
  try {
    await action()
    toast.success(t(done))
    return true
  } catch (err) {
    toast.error(messageFor(err, 'admin.errors'))
    return false
  }
}

async function submit(): Promise<void> {
  if (!body.value.trim() || writes.save.isPending.value) return
  const input = {
    id: editing.value?.id ?? crypto.randomUUID(),
    companyId: props.companyId,
    body: body.value.trim(),
    remindOn: remindOn.value || null,
  }
  if (await run(() => writes.save.mutateAsync(input), 'admin.notes.saved')) reset()
}

function setDone(note: CompanyNote, done: boolean): Promise<boolean> {
  return run(
    () => writes.setDone.mutateAsync({ id: note.id, done }),
    done ? 'admin.notes.doneToast' : 'admin.notes.undoneToast',
  )
}

async function remove(note: CompanyNote): Promise<void> {
  const ok = await confirm({
    title: t('admin.notes.deleteTitle'),
    description: t('admin.notes.deleteDescription'),
    confirmLabel: t('admin.notes.delete'),
    cancelLabel: t('common.cancel'),
    variant: 'destructive',
  })
  if (!ok) return
  const removed = await run(() => writes.remove.mutateAsync(note.id), 'admin.notes.deleted')
  if (removed && editing.value?.id === note.id) reset()
}

function reminderTone(note: CompanyNote): 'neutral' | 'warning' | 'info' {
  if (note.doneAt) return 'neutral'
  return note.remindOn! <= today ? 'warning' : 'info'
}
</script>

<template>
  <div>
    <form class="space-y-3 border-b p-5" novalidate @submit.prevent="submit">
      <div class="space-y-1.5">
        <Label for="note-body">
          {{ $t(editing ? 'admin.notes.editLabel' : 'admin.notes.newLabel') }}
        </Label>
        <TextArea
          id="note-body"
          v-model="body"
          rows="3"
          :maxlength="MAX_LENGTH"
          :placeholder="$t('admin.notes.placeholder')"
        />
      </div>
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div class="space-y-1.5">
          <Label for="note-remind">{{ $t('admin.notes.remind') }}</Label>
          <DatePicker id="note-remind" v-model="remindOn" clearable class="w-44" />
        </div>
        <div class="flex gap-2">
          <Button v-if="editing" type="button" variant="outline" @click="reset">
            {{ $t('common.cancel') }}
          </Button>
          <Button type="submit" :disabled="!body.trim() || writes.save.isPending.value">
            {{ $t(editing ? 'admin.notes.update' : 'admin.notes.add') }}
          </Button>
        </div>
      </div>
    </form>

    <QueryState
      padded
      :pending="notes.isPending.value"
      :failed="notes.isError.value"
      :error-text="$t('admin.loadError')"
      @retry="notes.refetch()"
    >
      <EmptyState v-if="!notes.data.value?.length" bare :text="$t('admin.notes.empty')" />
      <ul v-else class="divide-border/60 divide-y">
        <li
          v-for="note in notes.data.value"
          :key="note.id"
          class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 py-4"
        >
          <div class="min-w-0 flex-1 basis-60 space-y-1.5">
            <p class="text-foreground text-sm break-words whitespace-pre-wrap">{{ note.body }}</p>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span class="text-muted-foreground text-xs">{{
                formatDateTime(note.createdAt)
              }}</span>
              <StatusBadge v-if="note.remindOn" :tone="reminderTone(note)" :struck="!!note.doneAt">
                {{ $t('admin.notes.remindBadge', { date: formatDate(note.remindOn) }) }}
              </StatusBadge>
            </div>
          </div>
          <div class="-mr-2 flex shrink-0 items-center">
            <Button
              v-if="note.remindOn && !note.doneAt"
              variant="outline"
              size="sm"
              class="mr-1"
              @click="setDone(note, true)"
            >
              <Check aria-hidden="true" />{{ $t('admin.notes.done') }}
            </Button>
            <Button
              v-if="note.doneAt"
              variant="ghost"
              size="icon"
              :aria-label="$t('admin.notes.undo')"
              :data-tip="$t('admin.notes.undo')"
              @click="setDone(note, false)"
            >
              <Undo2 aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              :aria-label="$t('admin.notes.edit')"
              :data-tip="$t('admin.notes.edit')"
              @click="edit(note)"
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              :aria-label="$t('admin.notes.delete')"
              :data-tip="$t('admin.notes.delete')"
              @click="remove(note)"
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        </li>
      </ul>
    </QueryState>
    <p class="text-muted-foreground flex items-center gap-1.5 border-t px-5 py-3 text-xs">
      <BellRing class="size-3.5 shrink-0" aria-hidden="true" />{{ $t('admin.notes.hint') }}
    </p>
  </div>
</template>
