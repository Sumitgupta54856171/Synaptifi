import { API_BASE_URL, getAuthHeaders } from './api'
import type { InvoiceTaxItem, TaxSystemStats, ApplyTaxRequest } from '../types'

export interface FetchTaxInvoicesParams {
  tax_applied_only?: boolean
  tax_type_filter?: string
  skip?: number
  limit?: number
}

export async function fetchTaxInvoices(params: FetchTaxInvoicesParams = {}): Promise<InvoiceTaxItem[]> {
  const query = new URLSearchParams()
  if (params.tax_applied_only !== undefined) {
    query.set('tax_applied_only', String(params.tax_applied_only))
  }
  if (params.tax_type_filter) {
    query.set('tax_type_filter', params.tax_type_filter)
  }
  if (params.skip !== undefined) {
    query.set('skip', String(params.skip))
  }
  query.set('limit', String(params.limit ?? 5000))

  const url = `${API_BASE_URL}/api/tax-system/invoices?${query.toString()}`
  const headers = await getAuthHeaders()

  const response = await fetch(url, { headers })
  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Failed to fetch tax invoices: ${response.status} ${errorText}`)
  }
  return response.json()
}

export async function fetchTaxStats(): Promise<TaxSystemStats> {
  const url = `${API_BASE_URL}/api/tax-system/stats`
  const headers = await getAuthHeaders()

  const response = await fetch(url, { headers })
  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Failed to fetch tax statistics: ${response.status} ${errorText}`)
  }
  return response.json()
}

export async function applyInvoiceTax(invoiceId: number, payload: ApplyTaxRequest): Promise<InvoiceTaxItem> {
  const url = `${API_BASE_URL}/api/tax-system/invoices/${invoiceId}/apply-tax`
  const headers = await getAuthHeaders()
  headers['Content-Type'] = 'application/json'

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ detail: response.statusText }))
    throw new Error(errorData.detail || `Failed to apply tax to invoice #${invoiceId}`)
  }
  return response.json()
}

export async function removeInvoiceTax(invoiceId: number): Promise<InvoiceTaxItem> {
  const url = `${API_BASE_URL}/api/tax-system/invoices/${invoiceId}/remove-tax`
  const headers = await getAuthHeaders()

  const response = await fetch(url, {
    method: 'POST',
    headers,
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ detail: response.statusText }))
    throw new Error(errorData.detail || `Failed to remove tax from invoice #${invoiceId}`)
  }
  return response.json()
}
