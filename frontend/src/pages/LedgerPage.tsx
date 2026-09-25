import { useState } from 'react'
import { BankStatementUpload } from '../components/BankStatementUpload'
import {
  useLedger,
  useLedgerSummary,
  useCreateLedgerEntry,
} from '../hooks/useLedger'
import {
  LedgerSummaryCards,
  RecordTransactionForm,
  LedgerTable,
} from '../components/ledger'

export function LedgerPage() {
  const [filterMatched, setFilterMatched] = useState<'all' | 'unmatched' | 'matched'>('all')
  const [searchTerm, setSearchTerm] = useState('')

  // TanStack Queries & Mutations
  const {
    data: ledgerEntries = [],
    isLoading: ledgerLoading,
    refetch: refetchLedger,
  } = useLedger(filterMatched)

  const {
    data: summary = null,
    isLoading: summaryLoading,
    refetch: refetchSummary,
  } = useLedgerSummary()

  const createEntryMutation = useCreateLedgerEntry()

  const handleRefresh = async () => {
    await Promise.all([refetchLedger(), refetchSummary()])
  }

  // Fallback counts if summary not yet loaded
  const fallbackMatchedCount = ledgerEntries.filter((e) => e.is_matched).length
  const fallbackUnmatchedCount = ledgerEntries.length - fallbackMatchedCount
  const displayTotalTransactions = summary ? summary.total_transactions : ledgerEntries.length
  const displayUnmatchedCount = summary ? summary.unmatched_count : fallbackUnmatchedCount
  const displayMatchedCount = summary ? summary.matched_count : fallbackMatchedCount

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Bank Ledger</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Record bank deposits and view all incoming transaction records for AI invoice matching.
        </p>
      </div>

      {/* Summary Metrics */}
      <LedgerSummaryCards
        summary={summary}
        ledgerEntries={ledgerEntries}
        loading={ledgerLoading || summaryLoading}
      />

      {/* AI Bank Statement & Transaction Extraction Section */}
      <BankStatementUpload onUploadSuccess={handleRefresh} />

      {/* Form Card: Add Bank Transaction */}
      <RecordTransactionForm
        submitting={createEntryMutation.isPending}
        onSubmitTransaction={async (payload) => {
          await createEntryMutation.mutateAsync(payload)
        }}
      />

      {/* Ledger Table Section */}
      <LedgerTable
        entries={ledgerEntries}
        loading={ledgerLoading}
        searchTerm={searchTerm}
        filterMatched={filterMatched}
        displayTotalTransactions={displayTotalTransactions}
        displayUnmatchedCount={displayUnmatchedCount}
        displayMatchedCount={displayMatchedCount}
        onSearchChange={setSearchTerm}
        onFilterChange={setFilterMatched}
      />
    </div>
  )
}
