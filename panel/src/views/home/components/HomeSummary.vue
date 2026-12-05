<script setup lang="ts">
import type { AccountStatus } from '@/types/api'
import { ROLE_LABEL_KEYS } from '@/lib/account'
import { formatDate } from '@/lib/format'

defineProps<{ status: AccountStatus }>()
</script>

<template>
  <section class="space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight break-words">
      {{ status.companyName }}
    </h1>

    <dl class="grid gap-4 sm:grid-cols-3">
      <Card class="gap-1 p-4">
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('home.person') }}</dt>
        <dd class="text-foreground text-base font-semibold break-words">{{ status.fullName }}</dd>
      </Card>
      <Card class="gap-1 p-4">
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('home.role') }}</dt>
        <dd class="text-foreground text-base font-semibold">
          {{ $t(ROLE_LABEL_KEYS[status.role]) }}
        </dd>
      </Card>
      <Card class="gap-1 p-4">
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('home.subscriptionEnds') }}</dt>
        <dd class="text-foreground text-base font-semibold">
          {{ formatDate(status.subscriptionEndsOn) }}
        </dd>
      </Card>
    </dl>
  </section>
</template>
