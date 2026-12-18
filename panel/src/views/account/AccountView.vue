<script setup lang="ts">
import AccountDeletionSection from './components/AccountDeletionSection.vue'

const { user, status } = storeToRefs(useAuthStore())
</script>

<template>
  <!-- Hesap sayfası formlu kartlar içerir: okunur genişlikte kalır. -->
  <div class="max-w-3xl space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('accountPage.title') }}</h1>
    <Card class="p-6">
      <dl class="grid gap-4 sm:grid-cols-2">
        <div class="space-y-1">
          <dt class="text-muted-foreground text-xs font-medium">{{ $t('accountPage.name') }}</dt>
          <dd class="text-foreground text-sm font-medium break-words">
            {{ status?.fullName ?? '—' }}
          </dd>
        </div>
        <div class="space-y-1">
          <dt class="text-muted-foreground text-xs font-medium">{{ $t('accountPage.email') }}</dt>
          <dd class="text-foreground text-sm font-medium break-all">{{ user?.email }}</dd>
        </div>
      </dl>
    </Card>

    <AccountDeletionSection />
  </div>
</template>
