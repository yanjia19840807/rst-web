import { apiRequest } from '@/api/client'
import { downloadExcel } from '@/api/download'
import type { Exercise } from '@/features/exercise-management/types'

import type {
  BenchmarkingQuery,
  BenchmarkingView,
  DashboardResponse,
  RepositoryListQuery,
  RepositoryListView,
  SupportRepositoryQuery,
  SupportRepositoryResponse,
  ValidationWorkflowQuery,
  ValidationWorkflowView,
} from './types'

const base = '/api/v1/governance'

function appendPaging(search: URLSearchParams, params?: { page?: number; pageSize?: number }) {
  search.set('page', String(params?.page ?? 1))
  search.set('pageSize', String(params?.pageSize ?? 10))
}

function appendSort(search: URLSearchParams, params?: { sort?: string; direction?: 'asc' | 'desc' }) {
  if (!params?.sort) return
  search.set('sort', params.sort)
  if (params.direction) search.set('direction', params.direction)
}

function repositoryFilters(params?: RepositoryListQuery) {
  const search = new URLSearchParams()
  if (params) {
    const exerciseCode = params.exerciseCode?.trim()
    if (exerciseCode) search.set('exerciseCode', exerciseCode)
    if (params.center) search.set('center', params.center)
    if (params.domain) search.set('domain', params.domain)
    if (params.pl3Name) search.set('pl3Name', params.pl3Name)
    if (params.toolkitName) search.set('toolkitName', params.toolkitName)
    if (params.carrier) search.set('carrier', params.carrier)
    if (params.site) search.set('site', params.site)
    for (const country of params.customerCountries ?? []) {
      if (country) search.append('customerCountry', country)
    }
    for (const region of params.regions ?? []) {
      if (region) search.append('region', region)
    }
    for (const cluster of params.clusters ?? []) {
      if (cluster) search.append('cluster', cluster)
    }
    if (params.sizingMonth) search.set('sizingMonth', params.sizingMonth)
    if (params.validatedFrom) search.set('validatedFrom', params.validatedFrom)
    if (params.validatedTo) search.set('validatedTo', params.validatedTo)
    appendSort(search, params)
  }
  return search
}

function repositoryListQuery(params?: RepositoryListQuery) {
  const search = repositoryFilters(params)
  appendPaging(search, params)
  return `?${search.toString()}`
}

function supportRepositoryFilters(params?: SupportRepositoryQuery) {
  const search = new URLSearchParams()
  if (params) {
    const exerciseCode = params.exerciseCode?.trim()
    if (exerciseCode) search.set('exerciseCode', exerciseCode)
    if (params.center) search.set('center', params.center)
    if (params.domain) search.set('domain', params.domain)
    if (params.pl3Name) search.set('pl3Name', params.pl3Name)
    if (params.categoryId) search.set('categoryId', params.categoryId)
    if (params.toolkitName) search.set('toolkitName', params.toolkitName)
    if (params.carrier) search.set('carrier', params.carrier)
    if (params.site) search.set('site', params.site)
    if (params.customerCountry) search.set('customerCountry', params.customerCountry)
    if (params.sizingMonth) search.set('sizingMonth', params.sizingMonth)
    if (params.validatedFrom) search.set('validatedFrom', params.validatedFrom)
    if (params.validatedTo) search.set('validatedTo', params.validatedTo)
    appendSort(search, params)
  }
  return search
}

function supportRepositoryQuery(params?: SupportRepositoryQuery) {
  const search = supportRepositoryFilters(params)
  appendPaging(search, params)
  return `?${search.toString()}`
}

function validationWorkflowQuery(params?: ValidationWorkflowQuery) {
  const search = new URLSearchParams()
  if (params) {
    const exerciseCode = params.exerciseCode?.trim()
    if (exerciseCode) search.set('exerciseCode', exerciseCode)
    if (params.center) search.set('center', params.center)
    if (params.domain) search.set('domain', params.domain)
    if (params.pl3Name) search.set('pl3Name', params.pl3Name)
    if (params.toolkitName) search.set('toolkitName', params.toolkitName)
    if (params.carrier) search.set('carrier', params.carrier)
    if (params.site) search.set('site', params.site)
    if (params.customerCountry) search.set('customerCountry', params.customerCountry)
    if (params.currentStep) search.set('currentStep', params.currentStep)
    if (params.currentOwner) search.set('currentOwner', params.currentOwner)
    if (params.sizingMonth) search.set('sizingMonth', params.sizingMonth)
    if (params.agingMinDays != null) search.set('agingMinDays', String(params.agingMinDays))
    if (params.submittedFrom) search.set('submittedFrom', params.submittedFrom)
    if (params.submittedTo) search.set('submittedTo', params.submittedTo)
    appendSort(search, params)
  }
  appendPaging(search, params)
  return `?${search.toString()}`
}

function benchmarkingFilters(params?: BenchmarkingQuery) {
  const search = new URLSearchParams()
  if (params) {
    if (params.exerciseCode) search.set('exerciseCode', params.exerciseCode)
    if (params.center) search.set('center', params.center)
    if (params.domain) search.set('domain', params.domain)
    if (params.pl1) search.set('pl1', params.pl1)
    if (params.pl2) search.set('pl2', params.pl2)
    if (params.pl3Code) search.set('pl3Code', params.pl3Code)
    if (params.carrier) search.set('carrier', params.carrier)
    if (params.site) search.set('site', params.site)
    if (params.customerCountry) search.set('customerCountry', params.customerCountry)
    if (params.sizingMonth) search.set('sizingMonth', params.sizingMonth)
    if (params.validatedFrom) search.set('validatedFrom', params.validatedFrom)
    if (params.validatedTo) search.set('validatedTo', params.validatedTo)
    appendSort(search, params)
  }
  return search
}

function benchmarkingQuery(params?: BenchmarkingQuery) {
  const search = benchmarkingFilters(params)
  appendPaging(search, params)
  return `?${search.toString()}`
}

export const governanceApi = {
  dashboard: (params?: { regions?: string[]; clusters?: string[] }) => {
    const search = new URLSearchParams()
    for (const region of params?.regions ?? []) {
      if (region) search.append('region', region)
    }
    for (const cluster of params?.clusters ?? []) {
      if (cluster) search.append('cluster', cluster)
    }
    const query = search.toString()
    return apiRequest<DashboardResponse>(query ? `${base}/dashboard?${query}` : `${base}/dashboard`)
  },
  repository: (params?: RepositoryListQuery) =>
    apiRequest<RepositoryListView>(`${base}/repository${repositoryListQuery(params)}`),
  supportRepository: (params?: SupportRepositoryQuery) =>
    apiRequest<SupportRepositoryResponse>(
      `${base}/support-repository${supportRepositoryQuery(params)}`,
    ),
  benchmarking: (params?: BenchmarkingQuery) =>
    apiRequest<BenchmarkingView>(`${base}/benchmarking${benchmarkingQuery(params)}`),
  validationWorkflow: (params?: ValidationWorkflowQuery) =>
    apiRequest<ValidationWorkflowView>(
      `${base}/validation-workflow${validationWorkflowQuery(params)}`,
    ),
  repositoryToolkitInfo: (exerciseId: string) =>
    apiRequest<Exercise['snapshot']>(`${base}/repository/${exerciseId}/toolkit-info`),
  validationWorkflowToolkitInfo: (exerciseId: string) =>
    apiRequest<Exercise['snapshot']>(`${base}/validation-workflow/${exerciseId}/toolkit-info`),
  exportRepository: (params?: RepositoryListQuery) =>
    downloadExcel(
      `${base}/repository/export?${repositoryFilters(params).toString()}`,
      'rst-repository.xlsx',
    ),
  exportSupportRepository: (params?: SupportRepositoryQuery) =>
    downloadExcel(
      `${base}/support-repository/export?${supportRepositoryFilters(params).toString()}`,
      'support-repository.xlsx',
    ),
  exportBenchmarking: (params?: BenchmarkingQuery) =>
    downloadExcel(
      `${base}/benchmarking/export?${benchmarkingFilters(params).toString()}`,
      'benchmarking.xlsx',
    ),
}
