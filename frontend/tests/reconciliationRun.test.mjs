import assert from 'node:assert/strict'
import test from 'node:test'
import { CANCEL_RUN, monitorReconciliation, runNotice } from '../src/services/reconciliationRun.ts'

const endpoint = '/api/reconciliation/runs'
const headers = { Authorization: 'Bearer test', 'X-Company-ID': 'test-company' }
const queued = { id: 'run-1', status: 'queued', phase: 'Waiting for Celery' }
const completed = { id: 'run-1', status: 'completed', result: { preview: true, details: [] } }

function mockRuns(t, ...responses) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url, ...init })
    const next = responses.shift()
    if (next instanceof Error) throw next
    return Response.json(next)
  })
  return calls
}

test('defaults to preview, retries only GET, and reports server phases', async t => {
  const calls = mockRuns(t, queued, new Error('offline'), {
    ...queued, status: 'running', phase: 'Reviewing candidates',
  }, completed)
  const phases = []
  const result = await monitorReconciliation(endpoint, headers, { combination_limit: 4 }, phase => phases.push(phase))
  assert.deepEqual(result, completed.result)
  assert.equal(phases[0], queued.phase)
  assert.equal(phases.at(-1), 'Reviewing candidates')
  assert.deepEqual(JSON.parse(calls[0].body), { preview: true, combination_limit: 4 })
  assert.deepEqual(calls.map(c => c.method || 'GET'), ['POST', 'GET', 'GET', 'GET'])
  assert.equal(calls[3].url, endpoint + '/run-1')
  assert.deepEqual(calls[3].headers, headers)
})

test('cancels once in the original tenant and reports the confirmed outcome', async t => {
  const calls = mockRuns(t, queued, { ...queued, status: 'cancelled', phase: 'Stopped by user' })
  const controller = new AbortController()
  const cancel = () => controller.abort(CANCEL_RUN)
  await assert.rejects(monitorReconciliation(endpoint, headers, {}, cancel, controller.signal), error => {
    assert.equal(runNotice(error).type, 'info')
    assert.equal(error.message, 'Stopped by user')
    return true
  })
  assert.equal(calls.length, 2)
  assert.equal(calls[1].method, 'POST')
  assert.equal(calls[1].url, endpoint + '/run-1/cancel')
  assert.deepEqual(calls[1].headers, headers)
})

test('uses completed results if the server finishes before cancellation', async t => {
  mockRuns(t, queued, completed)
  const controller = new AbortController()
  const cancel = () => controller.abort(CANCEL_RUN)
  const result = await monitorReconciliation(endpoint, headers, {}, cancel, controller.signal)
  assert.deepEqual(result, completed.result)
})

test('leaving the page ends polling without submitting a cancel request', async t => {
  const calls = mockRuns(t, queued)
  const controller = new AbortController()
  const leave = () => controller.abort()
  await assert.rejects(monitorReconciliation(endpoint, headers, {}, leave, controller.signal), { name: 'AbortError' })
  assert.equal(calls.length, 1)
})

test('worker errors, unknown states and incomplete results stop immediately', async t => {
  const calls = mockRuns(t, { ...queued, status: 'failed', phase: 'Worker timeout' },
    { ...queued, status: 'unknown' }, { ...completed, result: null })
  await assert.rejects(monitorReconciliation(endpoint, headers), /Worker timeout/)
  await assert.rejects(monitorReconciliation(endpoint, headers), /valid result/)
  await assert.rejects(monitorReconciliation(endpoint, headers), /valid result/)
  assert.equal(calls.length, 3)
})

test('caps the entire watch even when status remains queued', async t => {
  const calls = mockRuns(t, queued)
  const deadline = new AbortController()
  t.mock.method(AbortSignal, 'timeout', ms => ms === 450_000 ? deadline.signal : new AbortController().signal)
  await assert.rejects(monitorReconciliation(endpoint, headers, {}, () => deadline.abort()), /Status checks stopped/)
  assert.equal(calls.length, 1)
})

test('times out a stalled submission without automatically replaying it', async t => {
  const request = new AbortController()
  t.mock.method(AbortSignal, 'timeout', ms => ms === 15_000 ? request.signal : new AbortController().signal)
  const send = t.mock.method(globalThis, 'fetch', async (_, { signal }) => {
    request.abort()
    signal.throwIfAborted()
  })
  await assert.rejects(monitorReconciliation(endpoint, headers, { preview: false }), /request timed out/)
  assert.equal(send.mock.callCount(), 1)
})
