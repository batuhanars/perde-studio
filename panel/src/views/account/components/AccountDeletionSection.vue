<script setup lang="ts">
import { toast } from 'vue-sonner'

const { t } = useI18n()
const { status } = storeToRefs(useAuthStore())
const { messageFor } = useErrorMessage()
const { isOwner, current, request } = useAccountDeletion()

const dialogOpen = ref(false)

async function submit(): Promise<void> {
  try {
    await request.mutateAsync()
    dialogOpen.value = false
    toast.success(t('deletion.requested'))
  } catch (err) {
    toast.error(messageFor(err, 'deletion.errors'))
  }
}
</script>

<template>
  <section v-if="isOwner && status" class="space-y-3">
    <h2 class="text-foreground text-base font-semibold">{{ $t('deletion.title') }}</h2>

    <p v-if="current.isPending.value" class="text-muted-foreground text-sm">
      {{ $t('common.loading') }}
    </p>

    <AlertMessage v-else-if="current.isError.value" variant="error">
      {{ $t('deletion.errors.unknown') }}
    </AlertMessage>

    <DeletionPendingNotice v-else-if="current.data.value" :request="current.data.value" />

    <Card v-else class="gap-4 p-5">
      <p class="text-muted-foreground text-sm">{{ $t('deletion.description') }}</p>
      <div>
        <Button variant="destructive" @click="dialogOpen = true">
          {{ $t('deletion.button') }}
        </Button>
      </div>
    </Card>

    <TypeNameDialog
      :open="dialogOpen"
      :title="$t('deletion.dialog.title')"
      :description="$t('deletion.dialog.description')"
      :expected-name="status.companyName"
      :confirm-label="$t('deletion.button')"
      :busy="request.isPending.value"
      @cancel="dialogOpen = false"
      @confirm="submit"
    />
  </section>
</template>
