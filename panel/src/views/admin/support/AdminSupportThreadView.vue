<script setup lang="ts">
import { toast } from 'vue-sonner'
import { useAdminSupportActions, useAdminSupportThread } from '@/composables/useSupport'
import { crumbOverride } from '@/lib/breadcrumb'
import AdminSupportCompany from './components/AdminSupportCompany.vue'

const route = useRoute()
const { t } = useI18n()
const { confirm } = useConfirm()
const { messageFor } = useErrorMessage()

const id = computed(() => String(route.params.id ?? ''))
const thread = useAdminSupportThread(id)
const { reply, close } = useAdminSupportActions()
const data = computed(() => thread.data.value)

watchEffect(() => {
  crumbOverride.value = data.value ? `#${data.value.no}` : null
})
onBeforeUnmount(() => {
  crumbOverride.value = null
})

const send = (body: string) => reply.mutateAsync({ id: id.value, body })

async function onClose(): Promise<void> {
  const ok = await confirm({
    title: t('support.closeTitle'),
    description: t('adminSupport.closeDescription'),
    confirmLabel: t('support.close'),
    cancelLabel: t('common.cancel'),
  })
  if (!ok) return
  try {
    await close.mutateAsync(id.value)
    toast.success(t('support.closed'))
  } catch (err) {
    toast.error(messageFor(err, 'admin.errors'))
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- Listeden gelen süzgeç ve sayfa adreste taşınır; geri dönünce aynen açılır. -->
    <RouterLink
      :to="{ name: 'admin-support', query: route.query }"
      class="text-muted-foreground inline-block text-sm hover:underline"
    >
      {{ $t('adminSupport.back') }}
    </RouterLink>

    <QueryState
      :pending="thread.isPending.value"
      :failed="thread.isError.value && !data"
      :error-text="$t('admin.loadError')"
      @retry="thread.refetch()"
    >
      <div v-if="data" class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div class="min-w-0 space-y-6">
          <div class="space-y-2">
            <div class="flex flex-wrap items-center gap-2">
              <SupportStatusBadge :status="data.status" />
              <span class="text-muted-foreground text-xs">
                #{{ data.no }} · {{ $t(`support.category.${data.category}`) }}
                <template v-if="data.memberName"> · {{ data.memberName }}</template>
              </span>
            </div>
            <div class="flex flex-wrap items-start justify-between gap-3">
              <h1 class="text-foreground min-w-0 text-2xl font-bold tracking-tight break-words">
                {{ data.subject }}
              </h1>
              <Button
                v-if="data.status !== 'closed'"
                variant="outline"
                :disabled="close.isPending.value"
                @click="onClose"
              >
                {{ $t('support.close') }}
              </Button>
            </div>
          </div>

          <SupportMessages
            :key="id"
            :messages="data.messages"
            :settled="thread.isFetchedAfterMount.value"
            viewer="admin"
            :customer-name="data.company.name ?? '—'"
          />
          <SupportReplyForm
            :key="id"
            :draft-key="`admin-${id}`"
            :recipient="data.company.name ?? '—'"
            :subject="data.subject"
            :send="send"
            error-prefix="support.errors"
          />
        </div>

        <AdminSupportCompany :thread="data" />
      </div>
    </QueryState>
  </div>
</template>
