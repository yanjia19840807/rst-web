<script setup lang="ts">
import { ref, watch } from 'vue'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { fieldErrors } from '@/lib/fieldErrors'

import { useTestMailMutation } from '../queries'
import type { TestRecipient } from '../types'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  suggested?: TestRecipient
}>()

const testMail = useTestMailMutation()
const address = ref('')
const error = ref('')

watch(open, (value) => {
  if (!value) return
  address.value = props.suggested?.address ?? ''
  error.value = ''
})

watch(address, () => {
  error.value = ''
})

function send() {
  if (testMail.isPending.value) return
  const recipient = address.value.trim()
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(recipient)) {
    error.value = 'Enter one email address.'
    return
  }
  testMail.mutate(recipient, {
    // The result, accepted or not, shows in the Email row.
    onSuccess: () => {
      open.value = false
    },
    onError: (failure) => {
      error.value = failure.message || 'Could not send the test email.'
    },
  })
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      class="sm:max-w-md"
      :close-on-outside="!testMail.isPending.value"
      :show-close-button="!testMail.isPending.value"
    >
      <DialogHeader>
        <DialogTitle>Send test email</DialogTitle>
        <DialogDescription>
          {{
            suggested?.redirected
              ? 'All mail from this environment is redirected to this address.'
              : 'Checks that RST can send mail. One test a minute.'
          }}
        </DialogDescription>
      </DialogHeader>
      <form id="test-mail-form" novalidate @submit.prevent="send">
        <Field :data-invalid="Boolean(error) || undefined">
          <FieldLabel for="test-mail-recipient">Email address *</FieldLabel>
          <Input
            id="test-mail-recipient"
            v-model="address"
            type="email"
            autocomplete="off"
            :disabled="testMail.isPending.value || suggested?.redirected"
            :aria-invalid="Boolean(error) || undefined"
          />
          <FieldError :errors="fieldErrors(error)" />
        </Field>
      </form>
      <DialogFooter class="mt-0">
        <Button
          type="button"
          variant="outline"
          :disabled="testMail.isPending.value"
          @click="open = false"
        >
          Cancel
        </Button>
        <Button type="submit" form="test-mail-form" :loading="testMail.isPending.value">
          Send
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
