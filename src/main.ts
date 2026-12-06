import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VueQueryPlugin } from '@tanstack/vue-query'

import { captureDevIdentityFromLocation } from './auth/dev-identity'
import { isSsoEnabled } from './auth/sso'
import { useSessionStore } from './auth/session'
import { queryClient } from './api/query-client'
import App from './App.vue'
import router from './router'
import './assets/main.css'

async function bootstrap() {
  captureDevIdentityFromLocation()

  const app = createApp(App)
  const pinia = createPinia()
  app.use(pinia)
  if (!isSsoEnabled()) {
    useSessionStore(pinia).applyLocalIdentity()
  }
  app.use(router)
  app.use(VueQueryPlugin, { queryClient })
  // First paint is the confirmed route. Mounting earlier uses START_LOCATION,
  // which has no layout and draws the main shell before sign-in.
  await router.isReady()
  app.mount('#app')
}

void bootstrap()
