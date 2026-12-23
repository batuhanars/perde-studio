<script setup lang="ts">
import type { AdminSupportThread } from '@/types/support'
import { formatDate, formatDateTime } from '@/lib/format'

defineProps<{ thread: AdminSupportThread }>()
</script>

<template>
  <Card class="gap-3 p-4">
    <h2 class="text-foreground text-sm font-semibold">{{ $t('adminSupport.company.title') }}</h2>
    <RouterLink
      :to="{ name: 'admin-company', params: { id: thread.company.id } }"
      class="text-primary font-medium break-words underline underline-offset-4"
    >
      {{ thread.company.name ?? '—' }}
    </RouterLink>
    <dl class="space-y-2 text-sm">
      <div>
        <dt class="text-muted-foreground text-xs">{{ $t('adminSupport.company.owner') }}</dt>
        <dd class="break-words">{{ thread.company.ownerName ?? '—' }}</dd>
        <dd v-if="thread.company.ownerEmail" class="break-all">
          <a :href="`mailto:${thread.company.ownerEmail}`" class="underline underline-offset-4">
            {{ thread.company.ownerEmail }}
          </a>
        </dd>
        <dd v-if="thread.company.ownerPhone">
          <a :href="`tel:${thread.company.ownerPhone}`" class="underline underline-offset-4">
            {{ thread.company.ownerPhone }}
          </a>
        </dd>
      </div>
      <div>
        <dt class="text-muted-foreground text-xs">{{ $t('adminSupport.company.plan') }}</dt>
        <dd class="flex flex-wrap items-center gap-2">
          <AdminPlanBadge
            :plan-code="thread.company.planCode"
            :status="thread.company.accountState"
          />
          {{ $t(`adminSupport.company.state.${thread.company.accountState}`) }}
        </dd>
        <dd class="text-muted-foreground text-xs">
          {{
            $t('adminSupport.company.ends', {
              date: formatDate(thread.company.subscriptionEndsOn),
            })
          }}
        </dd>
      </div>
      <div>
        <dt class="text-muted-foreground text-xs">{{ $t('adminSupport.company.tablet') }}</dt>
        <template v-if="thread.device">
          <dd>{{ thread.device.appVersion }} · {{ thread.device.deviceModel }}</dd>
          <dd class="text-muted-foreground text-xs">
            {{
              $t('adminSupport.company.lastSeen', {
                time: formatDateTime(thread.device.lastSeenAt),
              })
            }}
          </dd>
        </template>
        <dd v-else>{{ $t('adminSupport.company.noTablet') }}</dd>
      </div>
    </dl>
  </Card>
</template>
