import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import AuditDetails from '../components/AuditDetails.vue'
import { AUDIT_ENTITY_TYPES, auditActionsFor, auditDetailLines } from '../types'

describe('audit details', () => {
  it('writes one line per change and then the note', () => {
    expect(
      auditDetailLines({
        action: 'UPDATE',
        detail: {
          changes: [
            { field: 'Source', from: 'Timesheet', to: 'MyHR + SKPI' },
            { field: 'TMS Period', from: '2026-08-01 to 2026-08-31', to: null },
            { field: 'Countries removed', from: 'France', to: null },
            { field: 'Countries added', from: null, to: 'Italy' },
          ],
          note: 'Switch confirmed.',
        },
      }),
    ).toEqual([
      'Source: Timesheet → MyHR + SKPI',
      'TMS Period: 2026-08-01 to 2026-08-31 → —',
      'Countries removed: France',
      'Countries added: Italy',
      'Switch confirmed.',
    ])
  })

  it('shows deleted values without an arrow and nothing for old rows', () => {
    const changes = [{ field: 'Site code', from: 'CNCKG', to: null }]
    expect(auditDetailLines({ action: 'DELETE', detail: { changes } })).toEqual([
      'Site code: CNCKG',
    ])
    expect(auditDetailLines({ action: 'UPDATE', detail: null })).toEqual([])
  })

  it('offers the full list only when there is more than one line', async () => {
    expect(mount(AuditDetails, { props: { lines: [] } }).text()).toBe('—')
    const single = mount(AuditDetails, { props: { lines: ['Name: A → B'] } })
    expect(single.find('button').exists()).toBe(false)
    expect(single.text()).toBe('Name: A → B')

    const several = mount(AuditDetails, {
      props: { lines: ['Name: A → B', 'Order: 1 → 2', 'Note.'] },
      attachTo: document.body,
    })
    expect(several.text()).toContain('+2 more')
    await several.get('button').trigger('click')
    expect(document.body.textContent).toContain('Order: 1 → 2')
    several.unmount()
  })

  it('lists actions for every object type', () => {
    const all = auditActionsFor('').length
    const missing = AUDIT_ENTITY_TYPES.filter(({ value }) => auditActionsFor(value).length === all)
    expect(missing).toEqual([])
  })
})
