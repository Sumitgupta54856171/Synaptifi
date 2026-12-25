import { useState, useEffect, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SlidersHorizontal, Save, Zap } from 'lucide-react'
import {
  usePartialMatchingData,
  useAcceptPartialMutation,
  useRejectPartialMutation,
  useSendRemainderNoticeMutation,
  useApprovePartialCompleteMutation,
  usePartialSettings,
  useUpdatePartialSettingsMutation,
  useAutoApproveQualifiedPartialsMutation,
} from '../hooks/usePartialMatching'
import {
  PartialMatchingHeader,
  PartialMatchingStatsCards,
  PartialCandidatesList,
  ActivePartialInvoicesTable,
  PartialMatchingLifecycleCard,
  RejectPartialModal,
  RemainderNoticeModal,
} from '../components/partialMatching'
import type { PartialMatchCandidate } from '../types'

export function PartialMatchingPage() {
  const { data, isLoading, refetch } = usePartialMatchingData()
  const acceptMutation = useAcceptPartialMutation()
  const rejectMutation = useRejectPartialMutation()
  const noticeMutation = useSendRemainderNoticeMutation()
  const approveCompleteMutation = useApprovePartialCompleteMutation()
  const { data: partialSettings, isLoading: loadingSettings } = usePartialSettings()
  const updateSettingsMutation = useUpdatePartialSettingsMutation()
  const autoApproveMutation = useAutoApproveQualifiedPartialsMutation()

  const candidates = data?.candidates || []
  const activeInvoices = data?.activeInvoices || []
  const stats = data?.stats || null

  // Automated approval limit policy state
  const [limitMode, setLimitMode] = useState<'pct' | 'amount'>('pct')
  const [limitValue, setLimitValue] = useState<string>('')

  // Sync settings when loaded
  useEffect(() => {
    if (partialSettings) {
      if (partialSettings.partial_auto_accept_amount != null && partialSettings.partial_auto_accept_amount > 0) {
        setLimitMode('amount')
        setLimitValue(String(partialSettings.partial_auto_accept_amount))
      } else if (partialSettings.partial_auto_accept_pct != null && partialSettings.partial_auto_accept_pct > 0) {
        setLimitMode('pct')
        setLimitValue(String(partialSettings.partial_auto_accept_pct))
      } else {
        setLimitMode('pct')
        setLimitValue('5.0')
      }
    }
  }, [partialSettings])

  const handleSaveLimit = () => {
    const val = parseFloat(limitValue)
    if (isNaN(val) || val <= 0) {
      updateSettingsMutation.mutate({
        partial_auto_accept_pct: null,
        partial_auto_accept_amount: null,
      })
      return
    }
    if (limitMode === 'pct') {
      updateSettingsMutation.mutate({
        partial_auto_accept_pct: val,
        partial_auto_accept_amount: null,
      })
    } else {
      updateSettingsMutation.mutate({
        partial_auto_accept_amount: val,
        partial_auto_accept_pct: null,
      })
    }
  }

  const handleRunAutoApprove = () => {
    autoApproveMutation.mutate()
  }

  const [scanning, setScanning] = useState(false)
  const [processingCandidateId, setProcessingCandidateId] = useState<string | null>(null)

  // Candidate review state
  const [customNotes, setCustomNotes] = useState<Record<string, string>>({})
  const [sendEmailMap, setSendEmailMap] = useState<Record<string, boolean>>({})

  // Search filter
  const [searchQuery, setSearchQuery] = useState('')

  // Reject Modal
  const [rejectModalCandidate, setRejectModalCandidate] = useState<PartialMatchCandidate | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  // Remainder Notice Modal
  const [noticeInvoice, setNoticeInvoice] = useState<{
    id: number
    number: string
    vendor: string
    remaining: number
  } | null>(null)
  const [noticeMessage, setNoticeMessage] = useState('')

  const location = useLocation()
  const highlightId = (location.state as any)?.highlightInvoiceId

  // Smooth scroll to Active Invoices with Outstanding Partial Balances if routed here
  useEffect(() => {
    if (window.location.hash === '#active-partial-invoices' || highlightId) {
      const timer = setTimeout(() => {
        const el = document.getElementById('active-partial-invoices')
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      }, 350)
      return () => clearTimeout(timer)
    }
  }, [location.hash, highlightId])

  const handleRefresh = async () => {
    setScanning(true)
    try {
      await refetch()
    } finally {
      setScanning(false)
    }
  }

  const handleAcceptMatch = async (candidate: PartialMatchCandidate) => {
    setProcessingCandidateId(candidate.candidate_id)
    try {
      const notes = customNotes[candidate.candidate_id] || ''
      const shouldSendEmail = sendEmailMap[candidate.candidate_id] ?? true
      await acceptMutation.mutateAsync({
        invoice_id: candidate.invoice_id,
        ledger_id: candidate.ledger_id,
        custom_notes: notes || undefined,
        send_email: shouldSendEmail,
      })
    } finally {
      setProcessingCandidateId(null)
    }
  }

  const handleConfirmReject = async () => {
    if (!rejectModalCandidate) return
    try {
      await rejectMutation.mutateAsync({
        invoice_id: rejectModalCandidate.invoice_id,
        ledger_id: rejectModalCandidate.ledger_id,
        reason: rejectReason || undefined,
      })
      setRejectModalCandidate(null)
      setRejectReason('')
    } catch {}
  }

  const handleSendNotice = async () => {
    if (!noticeInvoice) return
    try {
      await noticeMutation.mutateAsync({
        invoiceId: noticeInvoice.id,
        message: noticeMessage || undefined,
      })
      setNoticeInvoice(null)
      setNoticeMessage('')
    } catch {}
  }

  // Filter candidates by search term
  const filteredCandidates = useMemo(() => {
    if (!searchQuery.trim()) return candidates
    const q = searchQuery.toLowerCase()
    return candidates.filter(
      (c) =>
        c.vendor_name.toLowerCase().includes(q) ||
        c.invoice_number.toLowerCase().includes(q) ||
        c.ledger_reference.toLowerCase().includes(q) ||
        c.ledger_description.toLowerCase().includes(q)
    )
  }, [candidates, searchQuery])

  // Filter active invoices by search term
  const filteredActiveInvoices = useMemo(() => {
    if (!searchQuery.trim()) return activeInvoices
    const q = searchQuery.toLowerCase()
    return activeInvoices.filter(
      (inv) =>
        inv.vendor_name.toLowerCase().includes(q) ||
        inv.invoice_number.toLowerCase().includes(q)
    )
  }, [activeInvoices, searchQuery])

  return (
    <div className="workspace-page space-y-8 animate-fade-in pb-16">
      {/* Page Header */}
      <PartialMatchingHeader
        scanning={scanning}
        loading={isLoading}
        onScan={handleRefresh}
        onRefresh={handleRefresh}
      />

      {/* Metric Summary Cards */}
      <PartialMatchingStatsCards
        stats={stats}
        activeInvoicesCount={activeInvoices.length}
        candidatesCount={candidates.length}
        loading={isLoading}
      />

      {/* Partial Shortfall Limit & Auto-Approve Policy Card */}
      <Card className="border-border/80 bg-card/60 backdrop-blur-xs shadow-xs">
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-semibold text-sm text-foreground">
                  Partial Shortfall Limit &amp; Auto-Approve Policy
                </h3>
                {partialSettings?.partial_auto_accept_pct ? (
                  <Badge variant="outline" className="text-xs bg-emerald-500/10 border-emerald-200 text-emerald-700 dark:text-emerald-300">
                    Active Limit: {partialSettings.partial_auto_accept_pct}%
                  </Badge>
                ) : partialSettings?.partial_auto_accept_amount ? (
                  <Badge variant="outline" className="text-xs bg-emerald-500/10 border-emerald-200 text-emerald-700 dark:text-emerald-300">
                    Active Limit: ${partialSettings.partial_auto_accept_amount.toFixed(2)}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-xs bg-muted text-muted-foreground">
                    Manual Approval Required
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Set maximum allowable shortfall tolerance (% or $). Outstanding partial invoices within this limit can be automatically settled as complete payment.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
              {/* Mode switch */}
              <div className="flex items-center rounded-lg border bg-muted/30 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setLimitMode('pct')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                    limitMode === 'pct'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Percentage (%)
                </button>
                <button
                  type="button"
                  onClick={() => setLimitMode('amount')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                    limitMode === 'amount'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Amount ($)
                </button>
              </div>

              {/* Input field */}
              <div className="relative w-28">
                <input
                  type="number"
                  step={limitMode === 'pct' ? '0.1' : '5'}
                  min="0"
                  max={limitMode === 'pct' ? '100' : '100000'}
                  value={limitValue}
                  onChange={(e) => setLimitValue(e.target.value)}
                  placeholder={limitMode === 'pct' ? 'e.g. 5.0' : 'e.g. 50'}
                  className="w-full text-xs font-mono font-medium rounded-lg border px-2.5 py-1.5 bg-background outline-none focus:ring-1 focus:ring-emerald-500"
                />
                <span className="absolute right-2.5 top-1.5 text-xs text-muted-foreground pointer-events-none">
                  {limitMode === 'pct' ? '%' : '$'}
                </span>
              </div>

              {/* Save Limit Button */}
              <Button
                size="sm"
                variant="outline"
                onClick={handleSaveLimit}
                disabled={updateSettingsMutation.isPending || loadingSettings}
                className="text-xs h-8 px-3 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 gap-1.5 text-emerald-700 dark:text-emerald-300"
              >
                <Save className="h-3.5 w-3.5" />
                {updateSettingsMutation.isPending ? 'Saving...' : 'Save Limit'}
              </Button>

              {/* Auto-Approve Qualified Button */}
              <Button
                size="sm"
                onClick={handleRunAutoApprove}
                disabled={
                  autoApproveMutation.isPending ||
                  (!partialSettings?.partial_auto_accept_pct && !partialSettings?.partial_auto_accept_amount) ||
                  activeInvoices.length === 0
                }
                className="text-xs h-8 px-3 bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs"
              >
                <Zap className={`h-3.5 w-3.5 ${autoApproveMutation.isPending ? 'animate-bounce' : ''}`} />
                {autoApproveMutation.isPending ? 'Approving...' : 'Auto-Approve Qualified'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filter / Search Bar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Input
            placeholder="Filter candidates or active partial invoices by vendor, invoice #, or transaction memo..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs h-9 bg-background"
          />
        </div>
      </div>

      {/* SECTION 1: CANDIDATES FOR HUMAN REVIEW */}
      <PartialCandidatesList
        candidates={filteredCandidates}
        loading={isLoading}
        processingCandidateId={processingCandidateId}
        customNotes={customNotes}
        sendEmailMap={sendEmailMap}
        onNotesChange={(id, val) => setCustomNotes((prev) => ({ ...prev, [id]: val }))}
        onEmailMapChange={(id, val) => setSendEmailMap((prev) => ({ ...prev, [id]: val }))}
        onAcceptMatch={handleAcceptMatch}
        onRequestReject={(c) => {
          setRejectModalCandidate(c)
          setRejectReason('')
        }}
      />

      {/* SECTION 2: ACTIVE PARTIALLY-PAID INVOICES TRACKER */}
      <ActivePartialInvoicesTable
        invoices={filteredActiveInvoices}
        highlightId={highlightId}
        approvingInvoiceId={
          approveCompleteMutation.isPending && approveCompleteMutation.variables
            ? approveCompleteMutation.variables.invoiceId
            : null
        }
        onSendNotice={(inv) => setNoticeInvoice(inv)}
        onApproveComplete={(invoiceId) => approveCompleteMutation.mutate({ invoiceId })}
      />

      {/* How Autonomous Partial Matching Operates Card */}
      <PartialMatchingLifecycleCard />

      {/* Modal: Reject Partial Match */}
      <RejectPartialModal
        candidate={rejectModalCandidate}
        rejectReason={rejectReason}
        rejecting={rejectMutation.isPending}
        onReasonChange={setRejectReason}
        onClose={() => setRejectModalCandidate(null)}
        onConfirmReject={handleConfirmReject}
      />

      {/* Modal: Send Remainder Notice */}
      <RemainderNoticeModal
        noticeInvoice={noticeInvoice}
        noticeMessage={noticeMessage}
        sendingNotice={noticeMutation.isPending}
        onMessageChange={setNoticeMessage}
        onClose={() => setNoticeInvoice(null)}
        onSend={handleSendNotice}
      />
    </div>
  )
}
