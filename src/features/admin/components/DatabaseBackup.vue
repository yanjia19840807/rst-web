<script setup lang="ts">
import { ref } from 'vue'
import { toast } from 'vue-sonner'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

import { downloadDatabaseBackup } from '../api'

const downloading = ref(false)

async function download() {
  downloading.value = true
  try {
    await downloadDatabaseBackup()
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
      <CardTitle>Download database</CardTitle>
      <CardDescription>
        Saves a SQL file of schema public. Restoring it replaces all data in the local database.
      </CardDescription>
    </CardHeader>
    <CardContent class="space-y-4 text-sm">
      <ol class="list-decimal space-y-2 pl-5 text-muted-foreground">
        <li>Use a local PostgreSQL superuser. The default postgres user is one.</li>
        <li>
          Check out the same application version as the server, start it once so Flyway creates
          the schema, then stop it.
        </li>
        <li>
          Restore with
          <code class="text-foreground">psql -v ON_ERROR_STOP=1 -d rst -f rst-backup-….sql</code>
        </li>
        <li>Start the application again. A complete file ends with <code class="text-foreground">RST backup complete</code>.</li>
      </ol>
      <p class="text-muted-foreground">
        The file contains the full database, including names and CCGIDs. Keep it on this computer.
        Do not commit it.
      </p>
      <Button :loading="downloading" @click="download">
        {{ downloading ? 'Downloading…' : 'Download backup' }}
      </Button>
    </CardContent>
  </Card>
</template>
