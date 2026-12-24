import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { ApiError, apiRequest } from '@/api/client'

import { homePathForRoles } from '@/navigation/home'

import {
  clearDevIdentity,
  displayNameForCcgid,
  markDevIdentityEstablished,
  resolveDevIdentity,
} from './dev-identity'
import { readDelegationId, writeDelegationId } from './delegation'
import {
  consumeSsoCallbackError,
  isSsoEnabled,
  markSignedOutLanding,
  redirectToSso,
  resetSsoCallbackFailure,
  SSO_LOGOUT_PATH,
} from './sso'
import {
  isAppRole,
  permissionsForRoles,
  ROLE_LABELS,
  type AppRole,
  type Permission,
} from './permissions'

export type CurrentUser = {
  ccgid: string
  displayName: string
  email: string
  roles: string[]
  scopes: string[]
  center?: string | null
  sourceMode?: string | null
  jobRole?: string | null
  positionIds?: string[] | null
  actor?: { ccgid: string; displayName: string } | null
  delegationId?: string | null
  delegatedPositionId?: string | null
  delegatedPositionRoles?: string[] | null
  delegatedOccupantName?: string | null
  /** Present on {@code dev}/{@code test} when test-login override is on. */
  devOverrideEnabled?: boolean | null
}

/** Same membership as rst-api {@code RstRoles.GRANT} and {@code RstRoles.ASSIGN}. */
const DELEGATION_ROLES: readonly AppRole[] = [
  'SUPERVISOR',
  'SR_MANAGER',
  'DOMAIN_HEAD',
  'LOCAL_TRANSFORMATION_HEAD',
]

const MAIL_ROLES: readonly AppRole[] = ['SUPERVISOR', 'SR_MANAGER', 'DOMAIN_HEAD', 'LOCAL_TRANSFORMATION_HEAD', 'ADMIN']

function userFromDevIdentity(): CurrentUser | null {
  const identity = resolveDevIdentity()
  if (!identity?.ccgid || !identity.role) return null
  const ccgid = identity.ccgid.toUpperCase()
  const role = identity.role.toUpperCase()
  const displayName = displayNameForCcgid(ccgid)
  return {
    ccgid,
    displayName,
    email: `${ccgid.toLowerCase()}@dev.local`,
    roles: [role],
    scopes: ['TIMESHEET', 'SELF'],
    center: identity.center ?? null,
    sourceMode: null,
    jobRole: null,
    positionIds: [],
    actor: { ccgid, displayName },
    delegationId: null,
    devOverrideEnabled: true,
  }
}

/**
 * Client session. Query-param identity is applied first so the shell has a role
 * while {@code GET /api/v1/me} is in flight.
 */
export const useSessionStore = defineStore('session', () => {
  const user = ref<CurrentUser | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const signedOut = ref(false)
  let loadPromise: Promise<void> | null = null

  const displayName = computed(() => user.value?.displayName ?? '')
  const ccgid = computed(() => user.value?.ccgid ?? '')
  const email = computed(() => user.value?.email ?? '')
  const sourceMode = computed(() => user.value?.sourceMode ?? null)
  const jobRole = computed(() => user.value?.jobRole ?? '')
  const positionIds = computed(() =>
    (user.value?.positionIds ?? []).map((id) => id.trim()).filter(Boolean).join(', '),
  )
  const roles = computed<AppRole[]>(() =>
    (user.value?.roles ?? []).map((role) => role.toUpperCase()).filter(isAppRole),
  )
  const permissions = computed(() => permissionsForRoles(roles.value))

  const rolesLabel = computed(() =>
    roles.value.map((role) => ROLE_LABELS[role]).join(' · '),
  )
  const homePath = computed(() => homePathForRoles(roles.value))

  const actingAs = computed(
    () => Boolean(user.value?.delegationId) && !user.value?.delegatedPositionId,
  )
  const coveringPosition = computed(() => Boolean(user.value?.delegatedPositionId))
  const coveredPositionLabel = computed(() => {
    return user.value?.delegatedPositionId?.trim() || ''
  })
  const coveredOccupantName = computed(() => user.value?.delegatedOccupantName?.trim() || '')
  const delegationBanner = computed(() => {
    if (coveringPosition.value && coveredPositionLabel.value) {
      return coveredOccupantName.value
        ? `You are a delegate for position ${coveredPositionLabel.value}, currently held by ${coveredOccupantName.value}.`
        : `You are a delegate for position ${coveredPositionLabel.value}.`
    }
    if (actingAs.value && displayName.value) {
      const role = rolesLabel.value || 'RST'
      return `You are a delegate for ${displayName.value} (${role}).`
    }
    return ''
  })
  const actorCcgid = computed(() => user.value?.actor?.ccgid ?? ccgid.value)
  const actorDisplayName = computed(() => user.value?.actor?.displayName ?? displayName.value)
  const delegationId = computed(() => user.value?.delegationId ?? readDelegationId())

  const contextLabel = computed(() => {
    if (!displayName.value) return ''
    return rolesLabel.value
      ? `${displayName.value} · ${rolesLabel.value}`
      : displayName.value
  })

  const canManageDelegation = computed(
    () => !actingAs.value && roles.value.some((role) => DELEGATION_ROLES.includes(role)),
  )

  const canViewDelegation = computed(
    () =>
      actingAs.value ||
      coveringPosition.value ||
      canManageDelegation.value ||
      roles.value.includes('AGENT'),
  )

  const canManageTeamDelegation = computed(
    () =>
      !actingAs.value && roles.value.some((role) => DELEGATION_ROLES.includes(role)),
  )

  const canManageMailPreferences = computed(
    () => !actingAs.value && roles.value.some((role) => MAIL_ROLES.includes(role)),
  )

  function applyLocalIdentity() {
    user.value = userFromDevIdentity()
    signedOut.value = false
    error.value = null
  }

  function resetForIdentityChange() {
    loadPromise = null
    user.value = null
    error.value = null
  }

  function acknowledgeSignedOut() {
    user.value = null
    error.value = null
    loading.value = false
    loadPromise = null
    signedOut.value = true
  }

  async function load(options?: { redirectOnUnauthorized?: boolean }) {
    if (isSsoEnabled()) {
      const callbackError = consumeSsoCallbackError()
      if (callbackError) {
        user.value = null
        signedOut.value = true
        error.value = callbackError
        loadPromise = null
        return
      }
    }
    if (signedOut.value) return
    if (loadPromise) return loadPromise
    const redirectOnUnauthorized = options?.redirectOnUnauthorized !== false
    if (isSsoEnabled()) {
      loading.value = true
      loadPromise = apiRequest<CurrentUser>('/api/v1/me', undefined, { redirectOnUnauthorized })
        .then((me) => {
          user.value = me
          signedOut.value = false
          error.value = null
          markDevIdentityEstablished()
          if (!me.delegationId && readDelegationId()) {
            writeDelegationId(null)
          }
        })
        .catch((err: unknown) => {
          if (err instanceof ApiError && err.status === 401) {
            clearDevIdentity()
            user.value = null
            if (redirectOnUnauthorized) {
              redirectToSso(typeof window === 'undefined' ? '/' : window.location.pathname)
            }
            return
          }
          error.value = err instanceof Error ? err.message : 'Could not load current user.'
        })
        .finally(() => {
          loading.value = false
        })
      return loadPromise
    }
    applyLocalIdentity()
    const localIdentity = userFromDevIdentity()
    if (!localIdentity) {
      return
    }
    loading.value = true
    loadPromise = apiRequest<CurrentUser>('/api/v1/me')
      .then((me) => {
        const local = localIdentity
        user.value = {
          ...local,
          displayName: me.ccgid === local.ccgid && me.displayName ? me.displayName : local.displayName,
          email: me.ccgid === local.ccgid && me.email ? me.email : local.email,
          center: me.ccgid === local.ccgid && me.center ? me.center : local.center,
          sourceMode: me.ccgid === local.ccgid && me.sourceMode ? me.sourceMode : local.sourceMode,
          jobRole: me.ccgid === local.ccgid && me.jobRole ? me.jobRole : local.jobRole,
          positionIds: me.ccgid === local.ccgid ? (me.positionIds ?? []) : local.positionIds,
          roles: me.ccgid === local.ccgid && me.roles?.length ? me.roles : local.roles,
          scopes: me.scopes?.length ? me.scopes : local.scopes,
          actor: me.ccgid === local.ccgid && me.actor ? me.actor : local.actor,
          delegationId: me.delegationId ?? null,
          delegatedPositionId: me.delegatedPositionId ?? null,
          delegatedPositionRoles: me.delegatedPositionRoles ?? [],
          delegatedOccupantName: me.delegatedOccupantName ?? null,
          devOverrideEnabled: true,
        }
        signedOut.value = false
        if (!me.delegationId && readDelegationId()) {
          writeDelegationId(null)
        }
      })
      .catch((err: unknown) => {
        applyLocalIdentity()
        error.value = err instanceof Error ? err.message : 'Could not load current user.'
      })
      .finally(() => {
        loading.value = false
      })
    return loadPromise
  }

  async function reload() {
    loadPromise = null
    await load()
  }

  async function actAs(id: string) {
    writeDelegationId(id)
    await reload()
  }

  async function stopActing() {
    writeDelegationId(null)
    await reload()
  }

  async function signOut() {
    writeDelegationId(null)
    clearDevIdentity()
    user.value = null
    error.value = null
    loadPromise = null
    signedOut.value = true
    if (isSsoEnabled() && typeof window !== 'undefined') {
      markSignedOutLanding()
      window.location.assign(SSO_LOGOUT_PATH)
    }
  }

  async function signIn() {
    signedOut.value = false
    loadPromise = null
    error.value = null
    if (isSsoEnabled()) {
      resetSsoCallbackFailure()
      redirectToSso()
      return
    }
    await load()
  }

  function hasPermission(permission: Permission) {
    return permissions.value.includes(permission)
  }

  function hasAnyPermission(required: readonly Permission[]) {
    return required.some((permission) => hasPermission(permission))
  }

  return {
    user,
    loading,
    error,
    signedOut,
    displayName,
    ccgid,
    email,
    sourceMode,
    jobRole,
    positionIds,
    roles,
    permissions,
    rolesLabel,
    homePath,
    contextLabel,
    actingAs,
    coveringPosition,
    coveredPositionLabel,
    coveredOccupantName,
    delegationBanner,
    actorCcgid,
    actorDisplayName,
    delegationId,
    canManageDelegation,
    canViewDelegation,
    canManageTeamDelegation,
    canManageMailPreferences,
    applyLocalIdentity,
    resetForIdentityChange,
    acknowledgeSignedOut,
    load,
    reload,
    actAs,
    stopActing,
    signOut,
    signIn,
    hasPermission,
    hasAnyPermission,
  }
})
