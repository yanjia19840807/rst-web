<script setup lang="ts">
import { ref } from 'vue'
import { toast } from 'vue-sonner'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

import { downloadDatabaseBackup } from '../api'
import { BACKUP_CONTENTS, type BackupContent } from '../types'

defineProps<{ version?: string | null }>()

const content = ref<BackupContent>('DATA')
const downloading = ref(false)

async function download() {
  downloading.value = true
  try {
    await downloadDatabaseBackup(content.value)
    toast.success('Backup downloaded.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Backup failed.')
  } finally {
    downloading.value = false
  }
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Backup</CardTitle>
      <CardDescription>Contains names and CCGIDs. Keep the file private.</CardDescription>
    </CardHeader>
    <CardContent class="grid gap-4">
      <fieldset class="grid gap-3 sm:grid-cols-2" :disabled="downloading">
        <legend class="sr-only">Backup content</legend>
        <label
          v-for="item in BACKUP_CONTENTS"
          :key="item.value"
          class="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-checked:border-primary has-checked:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
        >
          <input
            v-model="content"
            type="radio"
            name="backup-content"
            class="mt-0.5 size-4 shrink-0 accent-primary outline-none"
            :value="item.value"
          />
          <span class="grid gap-0.5">
            <span class="font-medium">{{ item.label }}</span>
            <span class="text-muted-foreground">{{ item.description }}</span>
          </span>
        </label>
      </fieldset>
      <div class="flex flex-wrap items-center gap-3">
        <Button :loading="downloading" @click="download">
          {{ downloading ? 'Downloading…' : 'Download backup' }}
        </Button>
        <span v-if="version" class="text-muted-foreground">Database version V{{ version }}</span>
      </div>
    </CardContent>
  </Card>
</template>
