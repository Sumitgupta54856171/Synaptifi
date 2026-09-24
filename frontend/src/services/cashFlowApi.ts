import { API_BASE_URL, getAuthHeaders } from './api'
import type {
  CashFlowAnalyticsResponse,
  CashFlowExplainRequest,
  CashFlowExplainResponse,
} from '../types'

export interface FetchCashFlowOptions {
  forecastDays?: number
  forecastMode?: 'daily' | '13w'
  scenario?: 'base' | 'conservative' | 'stress' | 'optimistic'
  consolidated?: boolean
  companyId?: number
  customBufferValue?: number
  customBufferType?: 'months_of_opex' | 'fixed_amount' | 'percent_of_burn'
}

export async function fetchCashFlowAnalytics(
  options: FetchCashFlowOptions | number = 30,
  consolidatedLegacy = false,
  companyIdLegacy?: number
): Promise<CashFlowAnalyticsResponse> {
  const authHeaders = await getAuthHeaders()
  const params = new URLSearchParams()

  let horizon = 30
  let mode: 'daily' | '13w' = 'daily'
  let scen: 'base' | 'conservative' | 'stress' | 'optimistic' = 'base'
  let isConsolidated = false
  let compId: number | undefined
  let customBufferVal: number | undefined
  let customBufferTyp: string | undefined

  if (typeof options === 'number') {
    horizon = options
    isConsolidated = consolidatedLegacy
    compId = companyIdLegacy
  } else {
    horizon = options.forecastDays ?? 30
    mode = options.forecastMode ?? 'daily'
    scen = options.scenario ?? 'base'
    isConsolidated = options.consolidated ?? false
    compId = options.companyId
    customBufferVal = options.customBufferValue
    customBufferTyp = options.customBufferType
  }

  params.set('forecast_days', String(horizon))
  params.set('forecast_mode', mode)
  params.set('scenario', scen)
  if (isConsolidated) params.set('consolidated', 'true')
  if (compId) params.set('company_id', String(compId))
  if (customBufferVal !== undefined && customBufferVal !== null) {
    params.set('custom_buffer_value', String(customBufferVal))
  }
  if (customBufferTyp) {
    params.set('custom_buffer_type', customBufferTyp)
  }

  const res = await fetch(`${API_BASE_URL}/api/cash-flow/analytics?${params.toString()}`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch cash flow analytics (${res.status})`)
  }
  return res.json()
}

export async function explainCashFlow(payload: CashFlowExplainRequest): Promise<CashFlowExplainResponse> {
  const authHeaders = await getAuthHeaders()
  authHeaders['Content-Type'] = 'application/json'

  const res = await fetch(`${API_BASE_URL}/api/cash-flow/explain`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to generate AI CFO explanation (${res.status})`)
  }
  return res.json()
}
