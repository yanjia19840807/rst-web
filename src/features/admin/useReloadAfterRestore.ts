import { watch } from 'vue'

import { useDatabaseOverviewQuery } from './queries'
import { reloadPage } from './reload'

/**
 * Reloads once a running restore finishes: every session from before it has ended,
 * and cached pages show replaced data. Use it above the tabs so it survives a tab switch.
 */
export function useReloadAfterRestore() {
  const overviewQuery = useDatabaseOverviewQuery()
  watch(
    () => overviewQuery.data.value?.latest,
    (latest, previous) => {
      if (previous?.state === 'RUNNING' && latest?.state === 'COMPLETED') reloadPage()
    },
  )
}
