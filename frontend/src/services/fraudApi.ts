import { API_BASE_URL, getAuthHeaders } from './api'
import type {
  FraudCheckBatchResponse,
  FraudEvaluatedInvoice,
  ImportCleanInvoicesResponse,
  Vendor,
  VendorCreate,
} from '../types'

/**
 * Upload an invoice document (PDF, PNG, JPG, CSV) and run the 4-tier fraud detection check:
 * 1. Vendor Impersonation (Bank Account Hijack)
 * 2. Domain & Email Spoofing (Lookalike Domains)
 * 3. Ghost Vendors (Fake Shell Companies)
 * 4. Historical Spike & Velocity Anomalies
 */
export async function uploadAndCheckFraudDocument(file: File): Promise<FraudCheckBatchResponse> {
  const authHeaders = await getAuthHeaders()
  const formData = new FormData()
  formData.append('file', file)

  // Remove Content-Type so browser sets boundary automatically
  const { 'Content-Type': _, ...headersWithoutContentType } = authHeaders as Record<string, string>

  const res = await fetch(`${API_BASE_URL}/api/fraud-detection/upload-and-check`, {
    method: 'POST',
    headers: headersWithoutContentType,
    body: formData,
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ detail: 'Failed to upload and evaluate document.' }))
    throw new Error(errorData.detail || 'Failed to upload and evaluate document.')
  }

  return res.json()
}

/**
 * Run 4-tier fraud detection on a JSON array of invoice objects.
 */
export async function checkInvoicesForFraud(invoices: any[]): Promise<FraudCheckBatchResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/fraud-detection/check-invoices`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ invoices }),
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ detail: 'Failed to check invoices.' }))
    throw new Error(errorData.detail || 'Failed to check invoices.')
  }

  return res.json()
}

/**
 * Scan all pending invoices currently in the database against trusted vendor baselines.
 */
export async function scanDbInvoicesForFraud(): Promise<FraudCheckBatchResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/fraud-detection/scan-db-invoices`, {
    method: 'POST',
    headers: authHeaders,
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ detail: 'Failed to scan database invoices.' }))
    throw new Error(errorData.detail || 'Failed to scan database invoices.')
  }

  return res.json()
}

/**
 * Fetch persistent audit records of evaluated invoices.
 */
export async function fetchFraudRecords(statusFilter?: string): Promise<FraudEvaluatedInvoice[]> {
  const authHeaders = await getAuthHeaders()
  const url = statusFilter
    ? `${API_BASE_URL}/api/fraud-detection/records?status_filter=${encodeURIComponent(statusFilter)}`
    : `${API_BASE_URL}/api/fraud-detection/records`

  const res = await fetch(url, {
    method: 'GET',
    headers: authHeaders,
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ detail: 'Failed to fetch fraud records.' }))
    throw new Error(errorData.detail || 'Failed to fetch fraud records.')
  }

  return res.json()
}

/**
 * Resolve a fraud record (quarantine, approve_clean, or dismiss).
 */
export async function resolveFraudRecord(
  recordId: number,
  action: 'quarantine' | 'approve_clean' | 'dismiss',
  notes?: string
): Promise<{ success: boolean; message: string; record: FraudEvaluatedInvoice }> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/fraud-detection/resolve/${recordId}`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ action, notes }),
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ detail: 'Failed to resolve fraud record.' }))
    throw new Error(errorData.detail || 'Failed to resolve fraud record.')
  }

  return res.json()
}

/**
 * Download an RFC 4180 CSV file containing ONLY verified correct invoices.
 */
export async function exportCleanInvoicesCSV(): Promise<{ blob: Blob; filename: string }> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/fraud-detection/export-clean-csv`, {
    method: 'GET',
    headers: authHeaders,
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ detail: 'Failed to download clean invoices CSV.' }))
    throw new Error(errorData.detail || 'Failed to download clean invoices CSV.')
  }

  let filename = 'clean_invoices.csv'
  const disposition = res.headers.get('content-disposition')
  if (disposition && disposition.includes('filename=')) {
    const match = disposition.match(/filename="?([^"]+)"?/)
    if (match && match[1]) {
      filename = match[1]
    }
  }

  const blob = await res.blob()
  return { blob, filename }
}

/**
 * 1-Click push of verified clean invoices to the standard invoices table.
 */
export async function importCleanInvoices(records?: any[]): Promise<ImportCleanInvoicesResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/fraud-detection/import-clean-invoices`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ records }),
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ detail: 'Failed to import clean invoices.' }))
    throw new Error(errorData.detail || 'Failed to import clean invoices.')
  }

  return res.json()
}

/**
 * Fetch verified trusted vendors registry.
 */
export async function fetchVendors(): Promise<Vendor[]> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/fraud-detection/vendors`, {
    method: 'GET',
    headers: authHeaders,
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ detail: 'Failed to fetch vendors.' }))
    throw new Error(errorData.detail || 'Failed to fetch vendors.')
  }

  return res.json()
}

/**
 * Add or update trusted vendor profile.
 */
export async function createOrUpdateVendor(vendor: VendorCreate): Promise<Vendor> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/fraud-detection/vendors`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify(vendor),
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ detail: 'Failed to save vendor profile.' }))
    throw new Error(errorData.detail || 'Failed to save vendor profile.')
  }

  return res.json()
}
