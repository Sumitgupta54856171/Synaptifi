import {
  ShieldAlert,
  Landmark,
  Mail,
  Building,
  TrendingUp,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { FraudStatusBadge } from './FraudStatusBadge'
import type { FraudEvaluatedInvoice } from '../../types'

interface FraudAuditModalProps {
  selectedAuditInvoice: FraudEvaluatedInvoice | null
  onClose: () => void
  formatCurrency: (val: number) => string
  onResolve: (id: number, action: 'quarantine' | 'approve_clean') => void
}

export function FraudAuditModal({
  selectedAuditInvoice,
  onClose,
  formatCurrency,
  onResolve,
}: FraudAuditModalProps) {
  return (
    <Dialog open={!!selectedAuditInvoice} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        {selectedAuditInvoice && (
          <>
            <DialogHeader>
              <div className="flex items-center justify-between pr-4">
                <DialogTitle className="text-base font-bold flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-indigo-600" />
                  Forensic Fraud Audit Report
                </DialogTitle>
                <FraudStatusBadge invoice={selectedAuditInvoice} />
              </div>
              <DialogDescription className="text-xs text-muted-foreground">
                Deep inspection for Invoice #{selectedAuditInvoice.invoice_number || selectedAuditInvoice.id} from {selectedAuditInvoice.vendor_name}.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 my-2">
              {/* Primary Rationale */}
              <div className="p-3 rounded-lg border border-border/70 bg-muted/40">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block mb-1">
                  Auditor Summary
                </span>
                <p className="text-xs font-medium text-foreground leading-relaxed">
                  {selectedAuditInvoice.reason}
                </p>
              </div>

              {/* 4 Checks Grid Breakdown */}
              <div className="space-y-3">
                <span className="text-xs font-semibold text-foreground block">4-Tier Detection Analysis:</span>

                {/* 1. Vendor Impersonation */}
                <div className="p-3 rounded-lg border border-border/60 bg-card">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Landmark className="h-3.5 w-3.5 text-rose-500" />
                      1. Vendor Impersonation (Bank Account Hijack)
                    </span>
                    {selectedAuditInvoice.signals?.some((s) => s.signal_type === 'bank_account_hijack') ? (
                      <Badge variant="destructive" className="text-[10px]">CRITICAL THREAT</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/40">PASSED</Badge>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-muted/30 p-2 rounded">
                    <div>
                      <span className="text-muted-foreground block text-[10px]">Invoice Bank Account:</span>
                      <span className="font-semibold text-foreground">{selectedAuditInvoice.bank_account_number || 'Not Stated'}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px]">Registered Account:</span>
                      <span className="font-semibold text-foreground">{selectedAuditInvoice.registered_bank_account || 'Not on File'}</span>
                    </div>
                  </div>
                </div>

                {/* 2. Domain & Email Spoofing */}
                <div className="p-3 rounded-lg border border-border/60 bg-card">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-amber-500" />
                      2. Domain & Email Spoofing (Lookalike Domains)
                    </span>
                    {selectedAuditInvoice.signals?.some((s) => s.signal_type === 'domain_email_spoofing') ? (
                      <Badge variant="destructive" className="text-[10px] bg-amber-600">SPOOFED SENDER</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/40">PASSED</Badge>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-muted/30 p-2 rounded">
                    <div>
                      <span className="text-muted-foreground block text-[10px]">Sender Email / Domain:</span>
                      <span className="font-semibold text-foreground truncate block">{selectedAuditInvoice.sender_email || 'Not Stated'}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px]">Registered Domain:</span>
                      <span className="font-semibold text-foreground">{selectedAuditInvoice.registered_domain || 'Unregistered'}</span>
                    </div>
                  </div>
                </div>

                {/* 3. Ghost Vendors */}
                <div className="p-3 rounded-lg border border-border/60 bg-card">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Building className="h-3.5 w-3.5 text-yellow-500" />
                      3. Ghost Vendors (Fake Shell Companies)
                    </span>
                    {selectedAuditInvoice.signals?.some((s) => s.signal_type === 'ghost_vendor_shell') ? (
                      <Badge variant="destructive" className="text-[10px] bg-yellow-600">FLAGGED SHELL</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/40">PASSED</Badge>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs bg-muted/30 p-2 rounded">
                    <div>
                      <span className="text-muted-foreground block text-[10px]">Tax ID (GST/EIN/VAT):</span>
                      <span className="font-semibold text-foreground font-mono">{selectedAuditInvoice.tax_id || 'Missing / None'}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px]">Physical Address:</span>
                      <span className="font-semibold text-foreground truncate block">{selectedAuditInvoice.physical_address || 'Missing'}</span>
                    </div>
                  </div>
                </div>

                {/* 4. Historical Spike & Velocity */}
                <div className="p-3 rounded-lg border border-border/60 bg-card">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <TrendingUp className="h-3.5 w-3.5 text-purple-500" />
                      4. Historical Spike & Velocity Anomalies
                    </span>
                    {selectedAuditInvoice.signals?.some((s) => s.signal_type === 'volume_anomaly') ? (
                      <Badge variant="destructive" className="text-[10px] bg-purple-600">VOLUME SPIKE</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/40">NORMAL RUN RATE</Badge>
                    )}
                  </div>
                  <div className="text-xs bg-muted/30 p-2 rounded">
                    <span className="text-muted-foreground block text-[10px]">Invoice Amount:</span>
                    <span className="font-bold text-foreground">{formatCurrency(selectedAuditInvoice.amount)}</span>
                  </div>
                </div>
              </div>

              {/* Recommendations */}
              {selectedAuditInvoice.recommendations?.length > 0 && (
                <div className="p-3 rounded-lg border border-indigo-500/30 bg-indigo-50/30 dark:bg-indigo-950/20">
                  <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 block mb-1">
                    Actionable Recommendations
                  </span>
                  <ul className="list-disc pl-4 text-xs text-foreground space-y-1">
                    {selectedAuditInvoice.recommendations.map((rec, rIdx) => (
                      <li key={rIdx}>{rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <DialogFooter className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
              <div className="flex items-center gap-2">
                {selectedAuditInvoice.id && (
                  <>
                    {selectedAuditInvoice.status !== 'quarantined' && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => onResolve(selectedAuditInvoice.id!, 'quarantine')}
                      >
                        Quarantine Invoice
                      </Button>
                    )}
                    {!selectedAuditInvoice.is_clean && (
                      <Button
                        variant="default"
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={() => onResolve(selectedAuditInvoice.id!, 'approve_clean')}
                      >
                        Approve Clean
                      </Button>
                    )}
                  </>
                )}
              </div>
              <Button variant="outline" size="sm" onClick={onClose}>
                Close
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
