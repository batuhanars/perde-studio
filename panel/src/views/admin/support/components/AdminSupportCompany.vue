<script setup lang="ts">
import type { AdminSupportThread } from '@/types/support'
import { Mail, Package, Phone, Tablet, User } from 'lucide-vue-next'
import { formatDate, formatDateTime } from '@/lib/format'

defineProps<{ thread: AdminSupportThread }>()
</script>

<template>
  <Card class="gap-4 p-5">
    <h2 class="text-foreground text-sm font-semibold">{{ $t('adminSupport.company.title') }}</h2>
    <RouterLink
      :to="{ name: 'admin-company', params: { id: thread.company.id } }"
      class="group focus-visible:ring-ring flex items-center gap-3 rounded-lg outline-none focus-visible:ring-3"
    >
      <InitialsBadge :name="thread.company.name ?? '—'" />
      <span
        class="text-foreground min-w-0 font-semibold break-words underline-offset-4 group-hover:underline"
      >
        {{ thread.company.name ?? '—' }}
      </span>
    </RouterLink>
    <dl class="space-y-3 text-sm">
      <div class="flex gap-3">
        <User class="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">{{ $t('adminSupport.company.owner') }}</dt>
          <dd class="break-words">{{ thread.company.ownerName ?? '—' }}</dd>
        </div>
      </div>
      <div v-if="thread.company.ownerEmail" class="flex gap-3">
        <Mail class="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">{{ $t('adminSupport.company.email') }}</dt>
          <dd class="break-all">
            <a
              :href="`mailto:${thread.company.ownerEmail}`"
              class="underline-offset-4 hover:underline"
            >
              {{ thread.company.ownerEmail }}
            </a>
          </dd>
        </div>
      </div>
      <div v-if="thread.company.ownerPhone" class="flex gap-3">
        <Phone class="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">{{ $t('adminSupport.company.phone') }}</dt>
          <dd>
            <a
              :href="`tel:${thread.company.ownerPhone}`"
              class="underline-offset-4 hover:underline"
            >
              {{ thread.company.ownerPhone }}
            </a>
          </dd>
        </div>
      </div>
      <div class="flex gap-3">
        <Package class="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">{{ $t('adminSupport.company.plan') }}</dt>
          <dd class="mt-0.5 flex flex-wrap items-center gap-2">
            <AdminPlanBadge
              :plan-code="thread.company.planCode"
              :status="thread.company.accountState"
            />
            {{ $t(`adminSupport.company.state.${thread.company.accountState}`) }}
          </dd>
          <dd class="text-muted-foreground mt-0.5 text-xs">
            {{
              $t('adminSupport.company.ends', {
                date: formatDate(thread.company.subscriptionEndsOn),
              })
            }}
          </dd>
        </div>
      </div>
      <div class="flex gap-3">
        <Tablet class="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div class="min-w-0">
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
      </div>
    </dl>
  </Card>
</template>
