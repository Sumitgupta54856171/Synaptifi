import { useState, useMemo } from 'react'
import { PlusCircle, Sparkles, Loader2 } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/sonner'

function getTodayString(): string {
  return new Date().toISOString().split('T')[0]
}

function addDays(dateStr: string, days: number): string {
  if (!dateStr) return ''
  try {
    const parts = dateStr.split('-')
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
      d.setDate(d.getDate() + days)
      const y = d.getFullYear()
      const m = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      return `${y}-${m}-${day}`
    }
  } catch {
    // fallback
  }
  return dateStr
}

interface CreateInvoiceFormProps {
  submitting: boolean
  onSubmitInvoice: (payload: {
    vendor_name: string
    amount: number
    invoice_date: string
    due_date: string
    payment_terms_days?: number
    ai_reconciliation_scheduled?: boolean
  }) => Promise<void>
}

export function CreateInvoiceForm({ submitting, onSubmitInvoice }: CreateInvoiceFormProps) {
  const [aiReconciliationScheduled, setAiReconciliationScheduled] = useState<boolean>(false)
  const [vendorName, setVendorName] = useState('')
  const [amount, setAmount] = useState('')
  const [invoiceDate, setInvoiceDate] = useState<string>(() => getTodayString())
  const [paymentTermsDays, setPaymentTermsDays] = useState<number>(30)
  const [dueDate, setDueDate] = useState<string>(() => addDays(getTodayString(), 30))

  const reconciliationDate = useMemo(() => {
    if (!aiReconciliationScheduled || !dueDate) return ''
    return addDays(dueDate, 1)
  }, [aiReconciliationScheduled, dueDate])

  const handleInvoiceDateChange = (newDate: string) => {
    setInvoiceDate(newDate)
    if (paymentTermsDays > 0) {
      setDueDate(addDays(newDate, paymentTermsDays))
    }
  }

  const handleTermsChange = (days: number) => {
    setPaymentTermsDays(days)
    if (invoiceDate) {
      setDueDate(addDays(invoiceDate, days))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const numericAmount = parseFloat(amount)
    if (isNaN(numericAmount) || numericAmount <= 0) {
      toast.error('Invalid amount', { description: 'Please enter a valid positive invoice amount.' })
      return
    }

    try {
      await onSubmitInvoice({
        vendor_name: vendorName.trim(),
        amount: numericAmount,
        invoice_date: invoiceDate,
        due_date: dueDate,
        payment_terms_days: aiReconciliationScheduled ? paymentTermsDays : undefined,
        ai_reconciliation_scheduled: aiReconciliationScheduled,
      })

      // Reset form
      setVendorName('')
      setAmount('')
      setInvoiceDate(getTodayString())
      setPaymentTermsDays(30)
      setDueDate(addDays(getTodayString(), 30))
      setAiReconciliationScheduled(false)
    } catch {
      // Handled by mutation
    }
  }

  return (
    <Card className="shadow-sm border-border">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-md bg-primary/10 text-primary">
            <PlusCircle className="h-4 w-4" />
          </div>
          <CardTitle className="text-base font-bold">Add New Invoice</CardTitle>
        </div>
        <CardDescription className="text-xs">
          Enter the vendor and billing details. Invoices will start in{' '}
          <strong className="text-foreground">pending</strong> status until matched by the AI reconciliation engine.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Scheduler Mode Toggle */}
          <div className="p-3 bg-muted/30 rounded-xl border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="ai-scheduler-checkbox"
                  className="text-xs font-bold text-foreground cursor-pointer flex items-center gap-1.5"
                >
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  AI Reconciliation Scheduler
                </label>
                <Badge
                  variant={aiReconciliationScheduled ? 'default' : 'secondary'}
                  className="text-[10px] font-mono"
                >
                  {aiReconciliationScheduled
                    ? 'Enabled (Payment Terms Active)'
                    : 'Disabled (General Invoice)'}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {aiReconciliationScheduled
                  ? 'Payment terms enabled. Scheduled reconciliation activates on due date + 1 day. Unmatched items route to Exception Review Queue.'
                  : 'General invoice with standard immediate AI reconciliation without scheduled delays.'}
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                id="ai-scheduler-checkbox"
                type="checkbox"
                checked={aiReconciliationScheduled}
                onChange={(e) => setAiReconciliationScheduled(e.target.checked)}
                className="sr-only peer"
                disabled={submitting}
              />
              <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary border border-input"></div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Vendor Name <span className="text-rose-500">*</span>
              </label>
              <Input
                type="text"
                placeholder="e.g. AWS Cloud Services, Stripe, Datadog"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                disabled={submitting}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Amount (USD) <span className="text-rose-500">*</span>
              </label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={submitting}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Invoice Date <span className="text-rose-500">*</span>
              </label>
              <Input
                type="date"
                value={invoiceDate}
                onChange={(e) => handleInvoiceDateChange(e.target.value)}
                disabled={submitting}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Payment Terms
              </label>
              <div className="flex items-center gap-1.5">
                {[15, 30, 45, 60].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => handleTermsChange(days)}
                    className={`px-2 py-1 text-xs rounded-md border font-mono transition-all ${
                      paymentTermsDays === days
                        ? 'bg-primary text-primary-foreground border-primary font-bold'
                        : 'bg-muted/40 text-muted-foreground border-input hover:bg-muted'
                    }`}
                  >
                    Net {days}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-border">
            <div className="text-xs text-muted-foreground flex items-center gap-3">
              <span>
                Calculated Due Date: <strong className="text-foreground">{dueDate || 'N/A'}</strong>
              </span>
              {aiReconciliationScheduled && (
                <span className="text-primary font-medium">
                  • AI Scheduled Check: <strong>{reconciliationDate}</strong>
                </span>
              )}
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto text-xs font-semibold gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Registering...
                </>
              ) : (
                <>
                  <PlusCircle className="h-4 w-4" />
                  Register Invoice
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
