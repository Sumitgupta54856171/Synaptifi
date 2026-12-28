import type { BannerNotification, ReconciliationResponse, RunReconciliationOptions } from '../types'

// Leave a short margin for the server's 420-second run deadline.
const MAX_RUN_MS = 450_000
const REQUEST_MS = 15_000
export const CANCEL_RUN = Symbol('cancel reconciliation')

interface RunState {
  id: string
  status: string
  phase?: string
  result?: ReconciliationResponse
}

class RunError extends Error {
  heading: string

  constructor(heading: string, message: string) {
    super(message)
    this.heading = heading
  }
}

class RunCancelled extends RunError {}
class ConnectionError extends RunError {}

export function runNotice(error: Error): BannerNotification {
  return {
    type: error instanceof RunCancelled ? 'info' : 'destructive',
    message: error instanceof RunError ? error.heading : 'Reconciliation failed',
    subMessage: error.message,
  }
}

function pause(ms: number, signal: AbortSignal) {
  signal.throwIfAborted()
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, ms)
    function abort() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    signal.addEventListener('abort', abort, { once: true })
  })
}

async function requestRun(
  url: string, init: RequestInit, failure: string, signal: AbortSignal,
): Promise<RunState> {
  const timeout = AbortSignal.timeout(REQUEST_MS)
  try {
    const response = await fetch(url, {
      ...init, cache: 'no-store', signal: AbortSignal.any([signal, timeout]),
    })
    const data = await response.json()
    if (!response.ok) {
      throw new RunError(failure, typeof data?.detail === 'string' ? data.detail : `HTTP ${response.status}`)
    }
    if (!data?.id || typeof data.id !== 'string' || typeof data.status !== 'string') {
      throw new RunError(failure, 'The server returned an incomplete run status.')
    }
    return data
  } catch (error) {
    signal.throwIfAborted()
    if (error instanceof RunError) throw error
    const cause = timeout.aborted ? 'The request timed out.' : 'The server response could not be read.'
    throw new ConnectionError(failure, `${cause} The run may still be active. Check your invoices before retrying.`)
  }
}

function outcome(run: RunState): ReconciliationResponse {
  if (run.status === 'cancelled') {
    throw new RunCancelled('Reconciliation cancelled', run.phase || 'The server stopped this run.')
  }
  if (run.status === 'failed') {
    throw new RunError('Reconciliation failed', run.phase || 'The worker could not finish this run.')
  }
  if (run.status === 'completed' && Array.isArray(run.result?.details) && typeof run.result.preview === 'boolean') {
    return run.result
  }
  throw new RunError('Result unavailable', 'The server did not return a valid result. Check your invoices before retrying.')
}

export async function monitorReconciliation(
  base: string,
  headers: Record<string, string>,
  options?: RunReconciliationOptions,
  onProgress?: (phase: string) => void,
  signal = new AbortController().signal,
): Promise<ReconciliationResponse> {
  const deadline = AbortSignal.timeout(MAX_RUN_MS)
  const watch = AbortSignal.any([signal, deadline])
  let run = await requestRun(base, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...options, preview: options?.preview !== false }),
  }, 'Could not confirm submission', watch)
  const url = `${base}/${encodeURIComponent(run.id)}`
  const getStatus = () => requestRun(url, { headers }, 'Could not check reconciliation', watch)
  let interval = 1_000
  try {
    while (run.status === 'queued' || run.status === 'running') {
      onProgress?.(run.phase || (run.status === 'queued' ? 'Waiting for a worker' : 'Processing invoices'))
      await pause(interval, watch)
      // Retry one lost status check. Never replay the submission or cancellation.
      run = await getStatus().catch(async error => {
        if (!(error instanceof ConnectionError)) throw error
        onProgress?.('Connection interrupted. Checking run status again…')
        await pause(interval, watch)
        return getStatus()
      })
      interval = Math.min(interval + 500, 4_000)
    }
  } catch (error) {
    if (deadline.aborted) {
      throw new RunError('Reconciliation timed out', 'Status checks stopped. Refresh invoices before retrying.')
    }
    if (signal.reason !== CANCEL_RUN) throw error
    // Completion can win the race with cancellation. Use the server's final state.
    run = await requestRun(`${url}/cancel`, { method: 'POST', headers }, 'Could not confirm cancellation', deadline)
  }
  return outcome(run)
}
