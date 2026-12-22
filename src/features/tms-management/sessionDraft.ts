import type { SessionFormValues } from './schemas/session'

const DRAFT_KEY = 'rst.tms.session-draft'

export type TmsSessionDraft = {
  ccgid: string
  sessionId: string | null
  toolkitId: string
  subtaskId: string
  processedVolume: number | ''
  reference: string
  remarks: string
}

function storage(): Storage | null {
  if (typeof sessionStorage === 'undefined') return null
  return sessionStorage
}

function asVolume(value: unknown): number | '' {
  if (value === '') return ''
  const volume = Number(value)
  return Number.isFinite(volume) ? volume : ''
}

export function readTmsSessionDraft(ccgid: string): TmsSessionDraft | null {
  const raw = storage()?.getItem(DRAFT_KEY)
  if (!raw || !ccgid) return null
  try {
    const parsed = JSON.parse(raw) as Partial<TmsSessionDraft>
    if (!parsed || typeof parsed !== 'object') return null
    if (parsed.ccgid !== ccgid) return null
    return {
      ccgid,
      sessionId: typeof parsed.sessionId === 'string' && parsed.sessionId ? parsed.sessionId : null,
      toolkitId: typeof parsed.toolkitId === 'string' ? parsed.toolkitId : '',
      subtaskId: typeof parsed.subtaskId === 'string' ? parsed.subtaskId : '',
      processedVolume: asVolume(parsed.processedVolume),
      reference: typeof parsed.reference === 'string' ? parsed.reference : '',
      remarks: typeof parsed.remarks === 'string' ? parsed.remarks : '',
    }
  } catch {
    return null
  }
}

export function writeTmsSessionDraft(draft: TmsSessionDraft) {
  if (!draft.ccgid) return
  storage()?.setItem(DRAFT_KEY, JSON.stringify(draft))
}

export function clearTmsSessionDraft() {
  storage()?.removeItem(DRAFT_KEY)
}

export function draftFromForm(
  ccgid: string,
  sessionId: string | null,
  values: SessionFormValues,
): TmsSessionDraft {
  return {
    ccgid,
    sessionId,
    toolkitId: values.toolkitId ?? '',
    subtaskId: values.subtaskId ?? '',
    processedVolume: values.processedVolume,
    reference: values.reference ?? '',
    remarks: values.remarks ?? '',
  }
}
