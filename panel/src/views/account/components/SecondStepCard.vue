<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { notifyError, notifySuccess } from '@/lib/notify'
import type { SecondStepDevice } from '@/lib/secondStepApi'
import SecondStepSetupDialog from './SecondStepSetupDialog.vue'

/** Hesabım (yalnız sistem yöneticisi): iki adımlı girişte kod üreten cihazlar. */
const QUERY_KEY = ['admin', 'second-step']
const { t } = useI18n()
const queryClient = useQueryClient()
const setupOpen = ref(false)
const removing = ref<SecondStepDevice | null>(null)

const { data, isError, refetch } = useQuery({
  queryKey: QUERY_KEY,
  queryFn: () => api.secondStep.list(),
})
const devices = computed(() => data.value ?? [])
const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY })

const remove = useMutation({
  mutationFn: (id: string) => api.secondStep.remove(id),
  onSuccess: () => notifySuccess(t('secondStep.removed')),
  onError: () => notifyError(t('secondStep.errors.unknown')),
  onSettled: () => {
    removing.value = null
    return refresh()
  },
})

function onAdded(): void {
  notifySuccess(t('secondStep.enabled'))
  void refresh()
}
</script>

<template>
  <Card class="gap-4 p-5">
    <h2 class="text-muted-foreground text-xs font-bold tracking-widest uppercase">
      {{ t('secondStep.title') }}
    </h2>
    <AlertMessage v-if="isError" variant="error">
      <p>{{ t('secondStep.loadFailed') }}</p>
      <button type="button" class="font-medium underline" @click="refetch()">
        {{ t('secondStep.retry') }}
      </button>
    </AlertMessage>
    <Skeleton v-else-if="!data" class="h-10 w-full" />
    <template v-else>
      <p class="text-foreground text-sm">
        {{ t(devices.length ? 'secondStep.on' : 'secondStep.off') }}
      </p>
      <ul v-if="devices.length" class="divide-y">
        <li v-for="d in devices" :key="d.id" class="flex items-center justify-between gap-4 py-2">
          <div class="min-w-0">
            <p class="text-foreground text-sm font-medium break-words">{{ d.name }}</p>
            <p class="text-muted-foreground text-xs">
              {{ t('secondStep.addedOn', { date: formatDate(d.addedOn) }) }}
            </p>
          </div>
          <Button variant="outline" size="sm" @click="removing = d">
            {{ t('secondStep.remove') }}
          </Button>
        </li>
      </ul>
      <p v-if="devices.length === 1" class="text-muted-foreground text-sm">
        {{ t('secondStep.spare') }}
      </p>
      <div>
        <Button variant="outline" @click="setupOpen = true">{{ t('secondStep.add') }}</Button>
      </div>
    </template>

    <SecondStepSetupDialog v-model:open="setupOpen" @added="onAdded" />
    <AlertDialog :open="removing !== null" @update:open="(v) => !v && (removing = null)">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{ t('secondStep.removeTitle', { name: removing?.name ?? '' }) }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ t(devices.length > 1 ? 'secondStep.removeText' : 'secondStep.removeLast') }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{{ t('common.cancel') }}</AlertDialogCancel>
          <Button
            variant="destructive"
            :disabled="remove.isPending.value"
            @click="removing && remove.mutate(removing.id)"
          >
            {{ t('secondStep.remove') }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </Card>
</template>
