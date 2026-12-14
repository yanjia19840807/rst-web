import { PERMISSIONS, type Permission } from '@/auth/permissions'

export type MenuItem = {
  label: string
  to: string
  permission: Permission
  /** Prefixes that should keep this item highlighted (detail/edit child routes). */
  match?: readonly string[]
}

/** Flat, de-duplicated app menu. Visibility is permission-driven. */
export const menuItems: readonly MenuItem[] = [
  {
    label: 'My TMS',
    to: '/agent/session',
    permission: PERMISSIONS.tmsSession,
  },
  {
    label: 'Completed Sessions',
    to: '/agent/sessions',
    permission: PERMISSIONS.tmsList,
    match: ['/agent/sessions'],
  },
  {
    label: 'Team TMS',
    to: '/supervisor/sessions',
    permission: PERMISSIONS.tmsTeamList,
    match: ['/supervisor/sessions'],
  },
  {
    label: 'Toolkits',
    to: '/supervisor/toolkits',
    permission: PERMISSIONS.toolkitManage,
    match: ['/supervisor/toolkits'],
  },
  {
    label: 'Exercises',
    to: '/supervisor/exercises',
    permission: PERMISSIONS.exerciseManage,
    match: ['/supervisor/exercises'],
  },
  {
    label: 'Approval Queue',
    to: '/approver/queue',
    permission: PERMISSIONS.approvalQueue,
    match: ['/approver/queue', '/approver/submissions'],
  },
  {
    label: 'Global Dashboard',
    to: '/approver/dashboard',
    permission: PERMISSIONS.governanceDashboard,
  },
  {
    label: 'RST Repository',
    to: '/approver/repository',
    permission: PERMISSIONS.governanceRepository,
  },
  {
    label: 'Support Repository',
    to: '/approver/support-repository',
    permission: PERMISSIONS.governanceSupport,
  },
  {
    label: 'Validation Workflow',
    to: '/approver/validation-workflow',
    permission: PERMISSIONS.governanceValidationWorkflow,
  },
  {
    label: 'Benchmarking',
    to: '/approver/benchmarking',
    permission: PERMISSIONS.governanceBenchmarking,
  },
  {
    label: 'Clusters',
    to: '/approver/clusters',
    permission: PERMISSIONS.geoClusterManage,
  },
  {
    label: 'Source Data',
    to: '/approver/timesheet-sync',
    permission: PERMISSIONS.timesheetSync,
  },
  {
    label: 'Support Categories',
    to: '/admin/support-categories',
    permission: PERMISSIONS.supportCategoryManage,
  },
  {
    label: 'Regions',
    to: '/admin/regions',
    permission: PERMISSIONS.geoRegionManage,
  },
  {
    label: 'Audit',
    to: '/admin/audit',
    permission: PERMISSIONS.auditRead,
  },
  {
    label: 'Database backup',
    to: '/admin/database-backup',
    permission: PERMISSIONS.databaseBackup,
  },
]

export function isMenuItemActive(item: MenuItem, path: string) {
  const prefixes = item.match ?? [item.to]
  return prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}

/** Agent-only users just time sessions — no sidebar of two TMS links. */
export function isAgentWorkspace(items: readonly Pick<MenuItem, 'to'>[]) {
  return items.length > 0 && items.every((item) => item.to.startsWith('/agent/'))
}
