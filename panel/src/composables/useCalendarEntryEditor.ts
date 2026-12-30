import {
  normalizeCalendarEntry,
  type CalendarEntry,
  type CalendarEntryInput,
} from '@shared/domain/calendarEntry'
import { newId } from '@shared/lib/id'
import { useCalendarActions } from '@/composables/useCalendar'
import { notifyError, notifySuccess } from '@/lib/notify'

interface EditorOptions {
  open: () => boolean
  /** `null`: yeni kayıt. */
  entry: () => CalendarEntry | null
  /** Yeni kaydın günü. */
  day: () => string
  writable: () => boolean
  /** Penceredeki başka bir iş sürüyor (ör. iş açma). */
  blocked?: () => boolean
  /** Yazma başarılı: pencere kapanır. */
  onDone: () => void
}

/** Takvim kaydının formu ve eylemleri; tam panelin penceresi ve sade görünüm aynısını kullanır. */
export function useCalendarEntryEditor(options: EditorOptions) {
  const { t } = useI18n()
  const { save, setDone, remove } = useCalendarActions()
  const { confirm } = useConfirm()
  const { writeErrorText } = useWriteError()

  const emptyForm = (): CalendarEntryInput => ({
    kind: 'measure',
    day: options.day(),
    time: null,
    customerId: null,
    brandId: null,
    title: null,
    note: null,
  })
  const form = ref<CalendarEntryInput>(emptyForm())
  /** Yeni kaydın kimliği form açılırken üretilir: yanıtı kaybolan gönderim tekrarlanınca ikinci kayıt açılmaz. */
  const id = ref('')
  /** Saat alanına kullanıcı dokundu mu (takvimden montajda işin saati ezilmesin diye). */
  const timeTouched = ref(false)

  watch(
    options.open,
    (isOpen) => {
      if (!isOpen) return
      const entry = options.entry()
      id.value = entry?.id ?? newId()
      form.value = entry
        ? {
            kind: entry.kind,
            day: entry.day,
            time: entry.time,
            customerId: entry.customerId,
            brandId: entry.brandId,
            title: entry.title,
            note: entry.note,
          }
        : emptyForm()
      timeTouched.value = false
      save.reset()
    },
    { immediate: true },
  )

  const clean = computed(() => normalizeCalendarEntry(form.value))
  const title = computed({
    get: () => form.value.title ?? '',
    set: (value) => (form.value.title = value),
  })
  const note = computed({
    get: () => form.value.note ?? '',
    set: (value) => (form.value.note = value),
  })
  const time = computed({
    get: () => form.value.time ?? '',
    set: (value) => {
      timeTouched.value = true
      form.value.time = value || null
    },
  })
  const saving = computed(() => save.isPending.value)
  const busy = computed(
    () =>
      save.isPending.value ||
      setDone.isPending.value ||
      remove.isPending.value ||
      (options.blocked?.() ?? false),
  )
  const errorText = computed(() => (save.error.value ? writeErrorText(save.error.value) : null))

  async function submit(): Promise<void> {
    if (!clean.value || busy.value || !options.writable()) return
    const added = options.entry() === null
    try {
      await save.mutateAsync({ id: id.value, input: clean.value })
    } catch {
      return // hata formda gösterilir, girilenler durur
    }
    notifySuccess(t(added ? 'calendar.form.added' : 'calendar.form.saved'))
    options.onDone()
  }

  async function toggleDone(): Promise<void> {
    const entry = options.entry()
    if (!entry || busy.value) return
    const done = entry.doneAt === null
    try {
      await setDone.mutateAsync({ id: entry.id, done })
    } catch (error) {
      notifyError(writeErrorText(error))
      return
    }
    notifySuccess(t(done ? 'calendar.form.doneSaved' : 'calendar.form.undoneSaved'))
    options.onDone()
  }

  async function deleteEntry(): Promise<void> {
    const entry = options.entry()
    if (!entry || busy.value) return
    const ok = await confirm({
      title: t('calendar.form.deleteTitle'),
      description: t('calendar.form.deleteDescription'),
      confirmLabel: t('calendar.form.delete'),
      cancelLabel: t('calendar.form.cancel'),
      variant: 'destructive',
    })
    if (!ok) return
    try {
      await remove.mutateAsync(entry.id)
    } catch (error) {
      notifyError(writeErrorText(error))
      return
    }
    notifySuccess(t('calendar.form.deleted'))
    options.onDone()
  }

  return {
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
  }
}
