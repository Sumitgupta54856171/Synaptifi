import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Bell,
  DollarSign,
  FileText,
  AlertCircle,
  HelpCircle,
  PlusCircle,
  Loader2,
} from 'lucide-react'

interface CreateReminderModalProps {
  open: boolean
  creating: boolean
  title: string
  category: 'payment_due' | 'invoice_generation' | 'audit' | 'custom'
  vendorName: string
  invoiceId: string
  amount: string
  remindDate: string
  frequency: string
  userEmail: string
  notes: string
  onTitleChange: (val: string) => void
  onCategoryChange: (val: 'payment_due' | 'invoice_generation' | 'audit' | 'custom') => void
  onVendorNameChange: (val: string) => void
  onInvoiceIdChange: (val: string) => void
  onAmountChange: (val: string) => void
  onRemindDateChange: (val: string) => void
  onFrequencyChange: (val: string) => void
  onUserEmailChange: (val: string) => void
  onNotesChange: (val: string) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
}

export function CreateReminderModal({
  open,
  creating,
  title,
  category,
  vendorName,
  invoiceId,
  amount,
  remindDate,
  frequency,
  userEmail,
  notes,
  onTitleChange,
  onCategoryChange,
  onVendorNameChange,
  onInvoiceIdChange,
  onAmountChange,
  onRemindDateChange,
  onFrequencyChange,
  onUserEmailChange,
  onNotesChange,
  onClose,
  onSubmit,
}: CreateReminderModalProps) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-indigo-600" />
              Schedule New Email Reminder
            </DialogTitle>
            <DialogDescription>
              Create an autonomous email notification for payment tracking or missing invoice generation.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4 max-h-[70vh] overflow-y-auto pr-1">
            {/* Category Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Reminder Type</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onCategoryChange('payment_due')
                    if (!title) onTitleChange('Payment Due Notice')
                  }}
                  className={`p-2.5 rounded-lg border text-left text-xs font-medium transition-all cursor-pointer ${
                    category === 'payment_due'
                      ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-semibold ring-1 ring-indigo-500'
                      : 'border-border bg-card text-muted-foreground hover:border-foreground/30'
                  }`}
                >
                  <div className="font-semibold text-foreground flex items-center gap-1.5">
                    <DollarSign className="h-3.5 w-3.5 text-indigo-600" />
                    Payment Due
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    Alert before vendor invoice due date
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCategoryChange('invoice_generation')
                    if (!title) onTitleChange('Request Vendor Invoice Generation')
                  }}
                  className={`p-2.5 rounded-lg border text-left text-xs font-medium transition-all cursor-pointer ${
                    category === 'invoice_generation'
                      ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-semibold ring-1 ring-indigo-500'
                      : 'border-border bg-card text-muted-foreground hover:border-foreground/30'
                  }`}
                >
                  <div className="font-semibold text-foreground flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 text-indigo-600" />
                    Invoice Generation
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    Follow up on missing or ungenerated bill
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCategoryChange('audit')
                    if (!title) onTitleChange('Reconciliation Audit Review')
                  }}
                  className={`p-2.5 rounded-lg border text-left text-xs font-medium transition-all cursor-pointer ${
                    category === 'audit'
                      ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-semibold ring-1 ring-indigo-500'
                      : 'border-border bg-card text-muted-foreground hover:border-foreground/30'
                  }`}
                >
                  <div className="font-semibold text-foreground flex items-center gap-1.5">
                    <AlertCircle className="h-3.5 w-3.5 text-indigo-600" />
                    Audit Task
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    Variance &amp; ledger reconciliation review
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCategoryChange('custom')
                    if (!title) onTitleChange('General Finance Reminder')
                  }}
                  className={`p-2.5 rounded-lg border text-left text-xs font-medium transition-all cursor-pointer ${
                    category === 'custom'
                      ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-semibold ring-1 ring-indigo-500'
                      : 'border-border bg-card text-muted-foreground hover:border-foreground/30'
                  }`}
                >
                  <div className="font-semibold text-foreground flex items-center gap-1.5">
                    <HelpCircle className="h-3.5 w-3.5 text-indigo-600" />
                    Custom
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    General financial reminder
                  </div>
                </button>
              </div>
            </div>

            {/* Title */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Reminder Title <span className="text-rose-500">*</span>
              </label>
              <Input
                placeholder="e.g. Ask TechCorp to generate September tax invoice"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                required
                className="bg-background"
              />
            </div>

            {/* Vendor & Amount & Invoice ID */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Target Vendor (opt)</label>
                <Input
                  placeholder="e.g. Acme Supplies"
                  value={vendorName}
                  onChange={(e) => onVendorNameChange(e.target.value)}
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Invoice ID (opt)</label>
                <Input
                  placeholder="e.g. INV-1042"
                  value={invoiceId}
                  onChange={(e) => onInvoiceIdChange(e.target.value)}
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Amount (USD, opt)</label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => onAmountChange(e.target.value)}
                  className="bg-background"
                />
              </div>
            </div>

            {/* Date & Frequency */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Remind Date <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="date"
                  value={remindDate}
                  onChange={(e) => onRemindDateChange(e.target.value)}
                  required
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Frequency</label>
                <select
                  value={frequency}
                  onChange={(e) => onFrequencyChange(e.target.value)}
                  className="w-full h-9 px-3 rounded-md border border-input bg-background text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="once">Once</option>
                  <option value="every_48h">Every 48 Hours</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>
            </div>

            {/* User Email Notification Destination */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Send Reminder Email To <span className="text-rose-500">*</span>
              </label>
              <Input
                type="email"
                placeholder="cfo@company.com"
                value={userEmail}
                onChange={(e) => onUserEmailChange(e.target.value)}
                required
                className="bg-background font-mono text-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                Your email address where the notification alert will be dispatched.
              </p>
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Remittance / Internal Notes <span className="text-muted-foreground">(optional)</span>
              </label>
              <Input
                placeholder="e.g. Ensure PO-9921 is attached when invoice is received"
                value={notes}
                onChange={(e) => onNotesChange(e.target.value)}
                className="bg-background"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={creating}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={creating}
              className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
            >
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Saving...
                </>
              ) : (
                <>
                  <PlusCircle className="h-4 w-4 mr-2" />
                  Create Reminder
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
