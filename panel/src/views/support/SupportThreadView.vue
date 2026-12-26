<script setup lang="ts">
import { CircleCheck } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { useSupportActions, useSupportThread } from '@/composables/useSupport'
import { crumbOverride } from '@/lib/breadcrumb'

const route = useRoute()
const { t } = useI18n()
const { confirm } = useConfirm()
const { messageFor } = useErrorMessage()

const id = computed(() => String(route.params.id ?? ''))
const thread = useSupportThread(id)
const { reply, close, markSeen } = useSupportActions()

const data = computed(() => thread.data.value)
const auth = useAuthStore()
const companyName = computed(() => auth.status?.companyName ?? '')

watchEffect(() => {
  crumbOverride.value = data.value ? `#${data.value.no}` : null
})
onBeforeUnmount(() => {
  crumbOverride.value = null
})

// Cevap ekranda görülünce bildirimi okundu olur (yeni cevap geldikçe yeniden).
const lastAnswerId = computed(
  () => data.value?.messages.filter((m) => m.author === 'admin').at(-1)?.id ?? null,
)
const visibility = useDocumentVisibility()
let seenAnswerId: string | null = null
watch(
  [lastAnswerId, visibility],
  ([answer, state]) => {
    // Arka plandaki sekmede gelen cevap görülmüş sayılmaz.
    if (answer === null || answer === seenAnswerId || state !== 'visible') return
    seenAnswerId = answer
    markSeen.mutate(id.value)
  },
  { immediate: true },
)

const send = (body: string) => reply.mutateAsync({ id: id.value, body })

/** Firma yalnız cevaplanmış talebi kapatır: cevap bekleyen talep yöneticinin listesinden düşmesin. */
async function onClose(): Promise<void> {
  const ok = await confirm({
    title: t('support.resolveTitle'),
    description: t('support.resolveDescription'),
    confirmLabel: t('support.resolve'),
    cancelLabel: t('common.cancel'),
  })
  if (!ok) return
  try {
    await close.mutateAsync(id.value)
    toast.success(t('support.closed'))
  } catch (err) {
    toast.error(messageFor(err, 'support.errors'))
  }
}
</script>

<template>
  <div class="max-w-4xl space-y-6">
    <BackLink :to="{ name: 'support' }">
      {{ $t('support.back') }}
    </BackLink>

    <QueryState
      skeleton="detail"
      :pending="thread.isPending.value"
      :failed="thread.isError.value && !data"
      :error-text="messageFor(thread.error.value, 'support.errors')"
      @retry="thread.refetch()"
    >
      <template v-if="data">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0 space-y-2">
            <h1 class="text-foreground text-2xl font-bold tracking-tight break-words hyphens-auto">
              {{ data.subject }}
            </h1>
            <div class="flex flex-wrap items-center gap-2">
              <SupportStatusBadge :status="data.status" />
              <span class="text-muted-foreground text-xs">
                #{{ data.no }} · {{ $t(`support.category.${data.category}`) }}
                <template v-if="data.status === 'closed'">
                  · {{ $t('support.reopenHint') }}
                </template>
              </span>
            </div>
          </div>
          <Button
            v-if="data.status === 'answered'"
            variant="outline"
            :disabled="close.isPending.value"
            @click="onClose"
          >
            <CircleCheck class="size-4" aria-hidden="true" />
            {{ $t('support.resolve') }}
          </Button>
        </div>

        <SupportMessages
          :key="id"
          :messages="data.messages"
          :settled="thread.isFetchedAfterMount.value"
          viewer="customer"
          :customer-name="companyName"
        >
          <SupportReplyForm
            :key="id"
            :draft-key="id"
            :recipient="$t('support.studio')"
            :send="send"
            error-prefix="support.errors"
          />
        </SupportMessages>
      </template>
    </QueryState>
  </div>
</template>
