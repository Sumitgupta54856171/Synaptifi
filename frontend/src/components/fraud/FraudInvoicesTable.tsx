import { ShieldCheck, Eye, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { FraudStatusBadge } from './FraudStatusBadge'
import type { FraudEvaluatedInvoice } from '../../types'

interface FraudInvoicesTableProps {
  invoices: FraudEvaluatedInvoice[]
  totalCount: number
  activeTab: string
  formatCurrency: (val: number) => string
  onSelectAuditInvoice: (inv: FraudEvaluatedInvoice) => void
  onResolve: (id: number, action: 'quarantine' | 'approve_clean') => void
}

export function FraudInvoicesTable({
  invoices,
  totalCount,
  activeTab,
  formatCurrency,
  onSelectAuditInvoice,
  onResolve,
}: FraudInvoicesTableProps) {
  return (
    <Card className="border border-border/70 shadow-sm overflow-hidden">
      <CardHeader className="bg-muted/30 border-b border-border/50 py-3.5 px-4 flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-sm font-semibold">
            {activeTab === 'clean'
              ? '🛡️ Verified Correct Invoices (Ready for Payment & CSV Download)'
              : activeTab === 'quarantined'
              ? '🚨 Quarantined High-Risk Threats'
              : activeTab === 'flagged'
              ? '⚠️ Invoices Requiring CFO Manual Review'
              : 'All Evaluated Invoices'}
          </CardTitle>
          <CardDescription className="text-xs">
            Click any invoice row to view forensic audit signals and extracted evidence.
          </CardDescription>
        </div>
        <div className="text-xs text-muted-foreground">
          Showing <span className="font-semibold text-foreground">{invoices.length}</span> of {totalCount} record(s)
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/40 border-b border-border/60 text-muted-foreground uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-2.5 px-4">Invoice / Date</th>
                <th className="py-2.5 px-4">Vendor</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
                <th className="py-2.5 px-4">Fraud Status</th>
                <th className="py-2.5 px-4 hidden md:table-cell">Bank Verification</th>
                <th className="py-2.5 px-4 hidden lg:table-cell">Domain / Sender</th>
                <th className="py-2.5 px-4 hidden xl:table-cell">Tax ID & Address</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {invoices.map((inv, idx) => (
                <tr
                  key={inv.id || idx}
                  className="hover:bg-muted/20 transition-colors cursor-pointer"
                  onClick={() => onSelectAuditInvoice(inv)}
                >
                  {/* Invoice & Date */}
                  <td className="py-3 px-4">
                    <div className="font-medium text-foreground">{inv.invoice_number || `INV-${inv.id || idx + 1}`}</div>
                    <div className="text-[11px] text-muted-foreground">{inv.due_date || inv.invoice_date || 'N/A'}</div>
                  </td>

                  {/* Vendor */}
                  <td className="py-3 px-4">
                    <div className="font-semibold text-foreground">{inv.vendor_name}</div>
                    {inv.registered_domain && (
                      <div className="text-[10px] text-muted-foreground font-mono">Ref: {inv.registered_domain}</div>
                    )}
                  </td>

                  {/* Amount */}
                  <td className="py-3 px-4 text-right font-bold text-foreground">
                    {formatCurrency(inv.amount)}
                  </td>

                  {/* Status */}
                  <td className="py-3 px-4">
                    <FraudStatusBadge invoice={inv} />
                  </td>

                  {/* Bank Verification */}
                  <td className="py-3 px-4 hidden md:table-cell">
                    {inv.bank_account_number ? (
                      <div className="font-mono text-[11px]">
                        {inv.registered_bank_account && inv.bank_account_number !== inv.registered_bank_account ? (
                          <span className="text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1">
                            <XCircle className="h-3 w-3" />
                            Mismatch: #{inv.bank_account_number}
                          </span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            #{inv.bank_account_number}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-[11px]">No bank info</span>
                    )}
                  </td>

                  {/* Domain / Sender */}
                  <td className="py-3 px-4 hidden lg:table-cell">
                    {inv.sender_email ? (
                      <div className="text-[11px] font-mono">
                        {inv.signals?.some((s) => s.signal_type === 'domain_email_spoofing') ? (
                          <span className="text-amber-600 dark:text-amber-400 font-semibold truncate block max-w-[180px]">
                            ⚠️ {inv.sender_email}
                          </span>
                        ) : (
                          <span className="text-muted-foreground truncate block max-w-[180px]">
                            {inv.sender_email}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-[11px]">No email</span>
                    )}
                  </td>

                  {/* Tax ID & Address */}
                  <td className="py-3 px-4 hidden xl:table-cell">
                    {inv.signals?.some((s) => s.signal_type === 'ghost_vendor_shell') ? (
                      <span className="text-yellow-700 dark:text-yellow-400 font-medium text-[11px] flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        PO Box / Missing Tax
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-[11px] font-mono">
                        {inv.tax_id ? `ID: ${inv.tax_id}` : 'Verified'}
                      </span>
                    )}
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => onSelectAuditInvoice(inv)}
                      >
                        <Eye className="h-3.5 w-3.5 mr-1" />
                        Evidence
                      </Button>
                      {inv.id && (
                        <>
                          {inv.status !== 'quarantined' && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-xs border-rose-300 text-rose-700 hover:bg-rose-50"
                              onClick={() => onResolve(inv.id!, 'quarantine')}
                            >
                              Quarantine
                            </Button>
                          )}
                          {!inv.is_clean && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-xs border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                              onClick={() => onResolve(inv.id!, 'approve_clean')}
                            >
                              Clear
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

              {invoices.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-muted-foreground">
                    <div className="flex flex-col items-center justify-center">
                      <ShieldCheck className="h-10 w-10 text-muted-foreground/40 mb-2" />
                      <p className="text-sm font-medium">No invoices match the current filter.</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Upload a new document or click "Load Demo Vectors" to test.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
