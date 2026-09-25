import { useState, useMemo } from 'react'
import {
  useSearchSuggestions,
  useAISearchMutation,
} from '../hooks/useFindInvoice'
import {
  SearchHeader,
  SearchInputBar,
  TransactionSpotlightCard,
  SearchMetricCards,
  SearchTabsBar,
  SearchChartsTab,
  SearchExecutiveReport,
  SearchInvoicesTable,
  SearchLedgerTable,
  SearchHistoryBar,
  type SearchTabKey,
} from '../components/search'
import type {
  AISearchQueryResponse,
  AISearchTransactionItem,
} from '../types'

const DEFAULT_SUGGESTIONS = [
  'Transaction ID 11 details & bank ledger match',
  'TXN-11 bank ledger record',
  'Acme Supplies 2026-09-15 payment kitni hai aur kya sabhi approved hai ya nahi ya fire invoice hai ya nahi',
  'Google vendor ki pending invoices kitni hai aur koi fire invoice hai ya nahi?',
  'AWS total payment kitni hai aur kya sabhi approved hai?',
  'Kya koi exception ya unapproved invoice bachi hai?',
  'Total unpaid amount kitna hai aur kaunse transactions unmatched hain?',
]

export function FindInvoicePage() {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<AISearchQueryResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<SearchTabKey>('all')
  const [history, setHistory] = useState<Array<{ query: string; timestamp: string }>>([])
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<number | null>(null)

  const { data: remoteSuggestions } = useSearchSuggestions()
  const suggestions = remoteSuggestions && remoteSuggestions.length > 0 ? remoteSuggestions : DEFAULT_SUGGESTIONS

  const searchMutation = useAISearchMutation()

  const handleSearch = (searchQuery?: string) => {
    const q = (searchQuery ?? query).trim()
    if (!q) return

    setError(null)
    searchMutation.mutate(q, {
      onSuccess: (resp) => {
        setResult(resp)
        setHistory((prev) => [
          { query: q, timestamp: new Date().toLocaleTimeString() },
          ...prev.filter((item) => item.query !== q).slice(0, 5),
        ])
      },
      onError: (err) => {
        setError(err.message || 'Failed to execute search. Please try again.')
      },
    })
  }

  const selectSuggestion = (s: string) => {
    setQuery(s)
    handleSearch(s)
  }

  // Target transaction spotlight helper
  const searchedTxId = result?.summary?.searched_transaction_id
  const targetTx: AISearchTransactionItem | null = useMemo(() => {
    if (!result?.matched_transactions || result.matched_transactions.length === 0) return null
    if (searchedTxId) {
      return (
        result.matched_transactions.find((tx) => tx.id === searchedTxId) ||
        result.matched_transactions.find((tx) => tx.matched_invoice_id === searchedTxId) ||
        result.matched_transactions.find((tx) => tx.reference_id?.includes(String(searchedTxId))) ||
        result.matched_transactions[0]
      )
    }
    if (result.matched_transactions.length === 1 || (result.invoices && result.invoices.length === 0)) {
      return result.matched_transactions[0]
    }
    return null
  }, [result, searchedTxId])

  // Chart data
  const statusPieData = useMemo(() => {
    if (!result) return []
    return [
      { name: 'Approved & Paid', count: result.summary.approved_count, color: '#10b981' },
      { name: 'Pending Approval', count: result.summary.pending_count, color: '#f59e0b' },
      { name: 'Fire / Exceptions', count: result.summary.exception_count, color: '#ef4444' },
      { name: 'Rejected', count: result.summary.rejected_count, color: '#64748b' },
    ].filter((item) => item.count > 0)
  }, [result])

  const amountBarData = useMemo(() => {
    if (!result || !result.invoices) return []
    return result.invoices.slice(0, 15).map((inv) => ({
      name: inv.invoice_number || `INV-${String(inv.id).padStart(4, '0')}`,
      amount: inv.amount,
      vendor: inv.vendor_name,
      status: inv.status,
      dueDate: inv.due_date,
      fill:
        inv.status === 'paid'
          ? '#10b981'
          : inv.status === 'exception_human_review'
          ? '#ef4444'
          : '#f59e0b',
    }))
  }, [result])

  return (
    <div className="space-y-6">
      {/* Top Banner Header */}
      <SearchHeader />

      {/* Prominent Search Input Box */}
      <SearchInputBar
        query={query}
        loading={searchMutation.isPending}
        suggestions={suggestions}
        hasHistory={history.length > 0}
        onQueryChange={setQuery}
        onSearch={handleSearch}
        onSelectSuggestion={selectSuggestion}
      />

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm flex items-center gap-3">
          <p className="font-medium">{error}</p>
        </div>
      )}

      {/* Active Search Result */}
      {result && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Executive Spotlight Card */}
          <TransactionSpotlightCard targetTx={targetTx} searchedTxId={searchedTxId} />

          {/* Key Metric KPI Cards */}
          <SearchMetricCards result={result} targetTx={targetTx} />

          {/* View Mode Toggle Bar */}
          <SearchTabsBar
            activeTab={activeTab}
            invoiceCount={result.invoices.length}
            ledgerCount={result.matched_transactions?.length || 0}
            onTabChange={setActiveTab}
          />

          {/* Interactive Financial Charts */}
          {(activeTab === 'all' || activeTab === 'charts') && result.invoices.length > 0 && (
            <SearchChartsTab
              invoices={result.invoices}
              totalInvoices={result.summary.total_invoices}
              totalAmount={result.summary.total_amount}
              statusPieData={statusPieData}
              amountBarData={amountBarData}
            />
          )}

          {/* AI Synthesized Intelligence Answer Card */}
          {(activeTab === 'all' || activeTab === 'report') && (
            <SearchExecutiveReport
              aiAnswer={result.ai_answer}
              extractedEntities={result.extracted_entities}
              suggestedFollowups={result.suggested_followups}
              onSelectSuggestion={selectSuggestion}
            />
          )}

          {/* Detailed Invoices Table */}
          {(activeTab === 'all' || activeTab === 'invoices') && (
            <SearchInvoicesTable
              invoices={result.invoices}
              expandedInvoiceId={expandedInvoiceId}
              onToggleExpand={(id) => setExpandedInvoiceId(expandedInvoiceId === id ? null : id)}
            />
          )}

          {/* Associated Bank Ledger Transactions */}
          {(activeTab === 'all' || activeTab === 'ledger') && (
            <SearchLedgerTable
              transactions={result.matched_transactions}
              targetTxId={targetTx?.id}
            />
          )}
        </div>
      )}

      {/* Query History in Session */}
      <SearchHistoryBar
        history={history}
        onSelectQuery={selectSuggestion}
        onClearHistory={() => setHistory([])}
      />
    </div>
  )
}
