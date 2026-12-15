import type { ColumnDef } from '@tanstack/vue-table'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { DataTable } from '@/components/ui/data-table'

import {
  createRstRepositoryColumns,
} from '../components/rstRepositoryColumns'
import {
  createSupportCategoryColumns,
  createSupportRowColumns,
} from '../components/supportRepositoryColumns'
import type { RepositoryRow, SupportCategorySummary, SupportRow } from '../types'

const repositoryRow: RepositoryRow = {
  exerciseId: 'HELPDESK',
  exerciseUuid: '',
  submissionId: '',
  carrier: 'CMA CGM',
  site: 'CRHER',
  country: 'CMA CGM',
  domain: 'OPS',
  pl1: '',
  pl2: '',
  pl3: '',
  toolkit: 'Helpdesk',
  kpi: 'MEXICO',
  deliveryHc: 1,
  rsHc: 2,
  support: 0,
  capacityCreation: null,
  capacityPct: null,
  volumeYoY: null,
  sizingMonth: '2026-12',
  validatedDate: '2026-12-15T02:18:00',
}

const supportRow: SupportRow = {
  exerciseNo: 'HELPDESK',
  exerciseUuid: '',
  submissionId: '',
  center: 'CMA CGM',
  domain: 'OPS',
  pl1: '',
  pl2: '',
  pl3: '',
  toolkit: 'Helpdesk',
  carriers: ['CMA CGM'],
  sites: ['CRHER'],
  customerCountries: ['MEXICO'],
  standardCategory: 'Desk',
  activity: 'Calls',
  frequency: 'Daily',
  volume: 10,
  uom: 'call',
  fte: 1.5,
  comments: 'note',
  sizingMonth: '2026-12',
  validatedDate: '2026-12-15T02:18:00',
}

const categoryRow: SupportCategorySummary = {
  category: 'Desk',
  supportFte: 1.5,
  pctOfSupport: '100%',
}

function footerAgainstHeaders<TData>(columns: ColumnDef<TData, unknown>[], data: TData[]) {
  const wrapper = mount(DataTable, {
    props: {
      columns: columns as ColumnDef<unknown, unknown>[],
      data: data as unknown[],
      resizable: true,
      columnLayoutKey: 'footer-alignment-spec',
    },
  })
  const headers = wrapper.findAll('thead th')
  const footer = wrapper.findAll('tfoot td')
  expect(footer).toHaveLength(headers.length)
  expect(footer.map((cell) => cell.attributes('style'))).toEqual(
    headers.map((cell) => cell.attributes('style')),
  )
  return {
    headers: headers.map((cell) => cell.text()),
    footer: footer.map((cell) => cell.text()),
  }
}

function valueUnder(headers: string[], footer: string[], header: string) {
  const index = headers.findIndex((label) => label.includes(header))
  expect(index).toBeGreaterThanOrEqual(0)
  return footer[index]
}

describe('repository total rows', () => {
  it('aligns RST Repository totals with their columns', () => {
    const { headers, footer } = footerAgainstHeaders(
      createRstRepositoryColumns({
        totals: {
          totalDeliveryHc: 1,
          totalRightSizingHc: 2,
          totalSupport: 0,
          totalCapacityCreation: null,
        },
      }),
      [repositoryRow],
    )

    expect(footer[0]).toBe('Total')
    expect(valueUnder(headers, footer, 'Delivery HC')).toBe('1.00')
    expect(valueUnder(headers, footer, 'Right Sizing HC')).toBe('2.00')
    expect(valueUnder(headers, footer, 'Production Support')).toBe('0.00')
    expect(valueUnder(headers, footer, 'Capacity Creation (HC)')).toBe('—')
    expect(valueUnder(headers, footer, 'Capacity Creation (%)')).toBe('—')
    expect(valueUnder(headers, footer, 'Volume Increase YoY')).toBe('—')
    expect(valueUnder(headers, footer, 'Validated at')).toBe('')
  })

  it('aligns support category totals with their columns', () => {
    const { headers, footer } = footerAgainstHeaders(
      createSupportCategoryColumns({ totalSupportFte: 1.5 }),
      [categoryRow],
    )

    expect(valueUnder(headers, footer, 'Standard Category')).toBe('Total')
    expect(valueUnder(headers, footer, 'Support')).toBe('1.50')
    expect(valueUnder(headers, footer, '% of support FTE')).toBe('100.0%')
  })

  it('places the support row total on Support FTE, not the next column', () => {
    const { headers, footer } = footerAgainstHeaders(
      createSupportRowColumns({ totals: { totalSupportFte: 1.5 } }),
      [supportRow],
    )

    expect(footer[0]).toBe('Total')
    expect(valueUnder(headers, footer, 'Support (FTE)')).toBe('1.50')
    expect(valueUnder(headers, footer, 'Comments')).toBe('')
    expect(valueUnder(headers, footer, 'Validated at')).toBe('')
  })
})
