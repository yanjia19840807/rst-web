<script setup lang="ts">
import { Info, Menu, TriangleAlert, X } from '@lucide/vue'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { queryClient } from '@/api/query-client'
import { DELEGATION_ENDED_EVENT } from '@/auth/delegation'
import { useSessionStore } from '@/auth/session'
import { useCenterCatalogStore } from '@/catalog/centerCatalog'
import { isSsoEnabled } from '@/auth/sso'
import AppBreadcrumb from '@/components/AppBreadcrumb.vue'
import { PAGE_ACTIONS_TARGET_ID } from '@/components/page-actions'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { mailAddressSource } from '@/lib/sourceCopy'
import { breadcrumbsForRoute, withHomeCrumb } from '@/navigation/breadcrumbs'
import { isAgentWorkspace, isMenuItemActive, menuItems } from '@/navigation/menu'
import { useBreadcrumbOverride } from '@/navigation/pageBreadcrumb'
import { appVersion } from '@/version'
import ThemeToggle from './ThemeToggle.vue'
import UserMenu from './UserMenu.vue'

defineProps<{
  busy?: boolean
}>()

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const catalog = useCenterCatalogStore()
if (!isSsoEnabled() && !session.user && !session.signedOut) {
  session.applyLocalIdentity()
}

async function onDelegationEnded() {
  await session.stopActing()
  queryClient.clear()
  toast.message('Delegation ended. You are back to your own account.')
  if (route.name === 'settings-delegation' && !session.canViewDelegation) {
    await router.push(session.homePath)
  }
  if (route.name === 'settings-mail' && !session.canManageMailPreferences) {
    await router.push(session.homePath)
  }
}

onMounted(() => {
  void session.load({ redirectOnUnauthorized: false }).then(() => {
    if (!isSsoEnabled() || session.user) void catalog.load()
  })
  window.addEventListener(DELEGATION_ENDED_EVENT, onDelegationEnded)
})

onUnmounted(() => {
  window.removeEventListener(DELEGATION_ENDED_EVENT, onDelegationEnded)
})

async function stopActing() {
  await session.stopActing()
  queryClient.clear()
  await router.push(session.homePath)
}

const menuOpen = ref(false)
const title = computed(() => {
  const value = route.meta.title
  return typeof value === 'string' ? value.trim() : ''
})
const subtitle = computed(() => {
  if (route.name === 'settings-mail') {
    return `Choose which RST mail this role should receive. Mail is sent to the address on your ${mailAddressSource()}.`
  }
  const value = route.meta.subtitle
  return typeof value === 'string' ? value.trim() : ''
})
const breadcrumbOverride = useBreadcrumbOverride()
const breadcrumbs = computed(() =>
  withHomeCrumb(breadcrumbOverride.value ?? breadcrumbsForRoute(route), session.homePath),
)

watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false
  },
)

const visibleMenu = computed(() =>
  menuItems.filter((item) => session.hasPermission(item.permission)),
)
const compactWorkspace = computed(() => isAgentWorkspace(visibleMenu.value))

const linkClass =
  'block rounded-md px-3 py-2.5 text-sm font-medium text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'

const activeLinkClass = 'bg-sidebar-accent text-sidebar-accent-foreground'
const copyrightYear = new Date().getFullYear()
</script>

<template>
  <div
    class="flex h-full min-h-0 flex-col overflow-hidden bg-background text-foreground"
    :class="compactWorkspace ? undefined : 'lg:grid lg:grid-cols-[240px_minmax(0,1fr)]'"
  >
    <div
      v-if="busy"
      class="pointer-events-none fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-brand-red/35"
      role="progressbar"
      aria-label="Loading page"
    >
      <div
        class="h-full w-1/3 bg-brand-red shadow-[0_0_8px_var(--brand-red)]"
        style="animation: route-progress 1.1s ease-in-out infinite"
      />
    </div>
    <a
      href="#main-content"
      class="sr-only z-50 rounded-md bg-background px-4 py-2 focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
    >
      Skip to content
    </a>

    <aside
      v-if="!compactWorkspace"
      class="relative z-40 min-h-0 shrink-0 bg-sidebar text-sidebar-foreground lg:z-auto lg:h-full lg:overflow-y-auto"
    >
      <div
        class="hidden h-16 items-center justify-between gap-3 border-b border-sidebar-border px-4 lg:flex lg:px-5"
      >
        <RouterLink
          :to="session.homePath"
          aria-label="Right Sizing Tool"
          class="flex min-w-0 items-center gap-3 font-semibold"
        >
          <span
            class="relative grid size-9 shrink-0 place-items-center rounded-md bg-white text-sm text-brand-navy after:absolute after:right-0 after:bottom-0 after:left-0 after:h-1 after:rounded-b-md after:bg-brand-red"
            aria-hidden="true"
          >
            RST
          </span>
          <span class="truncate">Right Sizing Tool</span>
        </RouterLink>
      </div>

      <button
        v-if="menuOpen"
        type="button"
        class="fixed inset-0 top-16 z-30 cursor-default bg-black/40 lg:hidden"
        aria-label="Close menu"
        @click="menuOpen = false"
      />

      <nav
        id="app-navigation"
        aria-label="Application"
        class="border-sidebar-border px-3 py-3 lg:static lg:z-auto lg:block lg:max-h-none lg:overflow-visible lg:border-t-0 lg:py-5 lg:shadow-none"
        :class="
          menuOpen
            ? 'absolute inset-x-0 top-16 z-40 block max-h-[calc(100svh-4rem)] overflow-y-auto border-t bg-sidebar shadow-lg'
            : 'hidden lg:block'
        "
      >
        <ul class="flex flex-col gap-1">
          <li v-for="item in visibleMenu" :key="item.to">
            <RouterLink
              :to="item.to"
              :class="[linkClass, isMenuItemActive(item, route.path) ? activeLinkClass : '']"
            >
              {{ item.label }}
            </RouterLink>
          </li>
        </ul>
      </nav>
    </aside>

    <div class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <header class="shrink-0 border-b bg-card">
        <div class="flex min-h-16 items-center justify-between gap-3 px-4 py-3 sm:gap-6 sm:px-6">
          <div class="flex min-w-0 flex-1 items-center gap-2 sm:gap-3 lg:gap-6">
            <Button
              v-if="!compactWorkspace"
              type="button"
              variant="ghost"
              size="icon"
              class="shrink-0 lg:hidden"
              :aria-expanded="menuOpen"
              aria-controls="app-navigation"
              :aria-label="menuOpen ? 'Close menu' : 'Open menu'"
              @click="menuOpen = !menuOpen"
            >
              <X v-if="menuOpen" />
              <Menu v-else />
            </Button>
            <RouterLink
              :to="session.homePath"
              aria-label="Right Sizing Tool"
              class="flex shrink-0 items-center"
              :class="compactWorkspace ? undefined : 'lg:hidden'"
            >
              <span
                class="relative grid size-9 place-items-center rounded-md bg-white text-sm text-brand-navy ring-1 ring-foreground/10 after:absolute after:right-0 after:bottom-0 after:left-0 after:h-1 after:rounded-b-md after:bg-brand-red"
                aria-hidden="true"
              >
                RST
              </span>
            </RouterLink>
            <div class="min-w-0 flex-1">
              <h1 v-if="title" class="truncate text-lg font-semibold">{{ title }}</h1>
              <p v-if="subtitle" class="hidden truncate text-sm text-muted-foreground lg:block">
                {{ subtitle }}
              </p>
            </div>
          </div>
          <div class="flex shrink-0 items-center gap-2 sm:gap-3">
            <span
              class="hidden text-xs leading-none whitespace-nowrap text-muted-foreground tabular-nums sm:inline"
            >
              v{{ appVersion }}
            </span>
            <div class="flex items-center gap-2">
              <ThemeToggle />
              <UserMenu />
            </div>
          </div>
        </div>
        <div
          v-show="breadcrumbs.length"
          class="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t px-4 py-2.5 sm:px-6"
        >
          <AppBreadcrumb :items="breadcrumbs" />
          <div
            :id="PAGE_ACTIONS_TARGET_ID"
            class="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2 empty:hidden"
          />
        </div>
        <Alert
          v-if="catalog.error && !catalog.ready"
          variant="warning"
          role="alert"
          class="rounded-none border-x-0 border-b-0 px-4 py-2.5 sm:px-6"
        >
          <TriangleAlert />
          <AlertTitle>Center catalog unavailable</AlertTitle>
          <AlertDescription>{{ catalog.error }}</AlertDescription>
        </Alert>
        <Alert
          v-if="session.delegationBanner"
          variant="info"
          role="status"
          class="rounded-none border-x-0 border-b-0 px-4 py-1.5 sm:px-6"
        >
          <Info />
          <AlertTitle class="font-normal leading-5">
            {{ session.delegationBanner }}
            <Button
              type="button"
              variant="link"
              class="ml-2 h-auto px-0 py-0 align-baseline font-medium"
              @click="stopActing"
            >
              Stop this delegation
            </Button>
          </AlertTitle>
        </Alert>
      </header>

      <main
        id="main-content"
        class="min-h-0 min-w-0 w-full flex-1 overflow-y-auto px-4 py-5 sm:px-6"
        :aria-busy="busy || catalog.loading ? 'true' : undefined"
      >
        <slot v-if="catalog.ready" />
      </main>

      <footer
        class="shrink-0 border-t bg-card px-4 py-3 text-center text-xs text-muted-foreground sm:px-6"
      >
        © {{ copyrightYear }} CMA CGM Group
      </footer>
    </div>
  </div>
</template>
