import { useState, useEffect, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { Input } from '@/components/ui/input'
import {
  usePartialMatchingData,
  useAcceptPartialMutation,
  useRejectPartialMutation,
  useSendRemainderNoticeMutation,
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

  const candidates = data?.candidates || []
  const activeInvoices = data?.activeInvoices || []
  const stats = data?.stats || null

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
        onSendNotice={(inv) => setNoticeInvoice(inv)}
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
