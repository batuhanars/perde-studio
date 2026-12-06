<script setup lang="ts">
/** Firma adını aynen yazarak onaylanan yıkıcı işlem diyaloğu. */
const props = defineProps<{
  open: boolean
  title: string
  description: string
  expectedName: string
  confirmLabel: string
  busy: boolean
}>()

const emit = defineEmits<{ cancel: []; confirm: [] }>()

const typed = ref('')
const matches = computed(() => typed.value.trim() === props.expectedName)

// Her açılışta boş başlar.
watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) typed.value = ''
  },
)
</script>

<template>
  <AlertDialog
    :open="open"
    @update:open="
      (v) => {
        if (!v) emit('cancel')
      }
    "
  >
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ title }}</AlertDialogTitle>
        <AlertDialogDescription>{{ description }}</AlertDialogDescription>
      </AlertDialogHeader>
      <div class="space-y-1.5">
        <Label for="type-name">{{ $t('typeName.label', { name: expectedName }) }}</Label>
        <Input id="type-name" v-model="typed" autocomplete="off" />
      </div>
      <AlertDialogFooter>
        <AlertDialogCancel @click="emit('cancel')">{{ $t('common.cancel') }}</AlertDialogCancel>
        <Button variant="destructive" :disabled="!matches || busy" @click="emit('confirm')">
          {{ confirmLabel }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
