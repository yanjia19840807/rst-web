export type ConnectionStatus = 'AVAILABLE' | 'UNAVAILABLE' | 'NOT_USED'

export type Connection = {
  id: string
  name: string
  status: ConnectionStatus
  checkedAt: string
  latencyMs?: number | null
  message?: string | null
}

export type MailStatus = 'NOT_USED' | 'NOT_TESTED' | 'ACCEPTED' | 'FAILED' | 'UNKNOWN'

export type MailState = {
  status: MailStatus
  testedAt?: string | null
  recipient?: string | null
  message?: string | null
}

export type Connections = {
  items: Connection[]
  mail: MailState
  testRecipient: TestRecipient
}

export type TestRecipient = {
  address?: string | null
  /** Every mail goes to this address, whatever is entered. */
  redirected: boolean
}

export type DailyCount = {
  date: string
  count: number
}

export type SystemOverview = {
  appVersion?: string | null
  builtAt?: string | null
  databaseVersion?: string | null
  operations: DailyCount[]
}
