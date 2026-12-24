<script setup lang="ts">
import PasswordChangeDialog from './PasswordChangeDialog.vue'

/** Kişi ve parola: ad ve e-posta salt okunur, parola pencereden değişir. */
const { user, status, isSystemAdmin } = storeToRefs(useAuthStore())
const dialogOpen = ref(false)
</script>

<template>
  <Card class="gap-4 p-5">
    <h2 class="text-muted-foreground text-xs font-bold tracking-widest uppercase">
      {{ $t('accountPage.person') }}
    </h2>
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
        <dd v-if="!isSystemAdmin" class="text-xs">
          <RouterLink :to="{ name: 'support' }" class="text-muted-foreground underline">
            {{ $t('accountPage.emailHint') }}
          </RouterLink>
        </dd>
      </div>
    </dl>
    <div>
      <Button variant="outline" @click="dialogOpen = true">
        {{ $t('accountPage.password.button') }}
      </Button>
    </div>
    <PasswordChangeDialog v-model:open="dialogOpen" />
  </Card>
</template>
