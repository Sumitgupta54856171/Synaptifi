import React, { useState, useEffect } from 'react'
import { Receipt, DollarSign, Percent, RefreshCw } from 'lucide-react'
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
import { toast } from '@/components/ui/sonner'
import type { InvoiceTaxItem, ApplyTaxRequest } from '../../types'

interface ConfigureTaxModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: InvoiceTaxItem | null
  onSaveTax: (invoiceId: number, payload: ApplyTaxRequest) => Promise<void>
  isSubmitting: boolean
}

export const ConfigureTaxModal: React.FC<ConfigureTaxModalProps> = ({
  open,
  onOpenChange,
  item,
  onSaveTax,
  isSubmitting,
}) => {
  const [modalSubtotal, setModalSubtotal] = useState<string>('10000')
  const [modalTaxRate, setModalTaxRate] = useState<string>('18')
  const [modalTaxAmount, setModalTaxAmount] = useState<string>('1800')
  const [modalTotal, setModalTotal] = useState<string>('11800')
  const [modalTaxType, setModalTaxType] = useState<string>('GST')

  useEffect(() => {
    if (item) {
      if (item.tax_applied) {
        setModalSubtotal(item.subtotal.toString())
        setModalTaxRate(item.tax_rate.toString())
        setModalTaxAmount(item.tax_amount.toString())
        setModalTotal(item.total.toString())
        setModalTaxType(item.tax_type || 'GST')
      } else {
        const gross = item.total || 0
        const sub = Math.round((gross / 1.18) * 100) / 100
        const tax = Math.round((gross - sub) * 100) / 100
        setModalSubtotal(sub.toString())
        setModalTaxRate('18')
        setModalTaxAmount(tax.toString())
        setModalTotal(gross.toString())
        setModalTaxType('GST')
      }
    } else {
      setModalSubtotal('10000')
      setModalTaxRate('18')
      setModalTaxAmount('1800')
      setModalTotal('11800')
      setModalTaxType('GST')
    }
  }, [item, open])

  const handleSubtotalChange = (val: string) => {
    setModalSubtotal(val)
    const numSub = parseFloat(val)
    const numRate = parseFloat(modalTaxRate)
    if (!isNaN(numSub) && numSub >= 0) {
      const taxAmt = !isNaN(numRate) ? Math.round(numSub * (numRate / 100) * 100) / 100 : 0
      setModalTaxAmount(taxAmt.toFixed(2))
      setModalTotal((numSub + taxAmt).toFixed(2))
    }
  }

  const handleTaxRateChange = (val: string) => {
    setModalTaxRate(val)
    const numSub = parseFloat(modalSubtotal)
    const numRate = parseFloat(val)
    if (!isNaN(numSub) && numSub >= 0) {
      const taxAmt = !isNaN(numRate) ? Math.round(numSub * (numRate / 100) * 100) / 100 : 0
      setModalTaxAmount(taxAmt.toFixed(2))
      setModalTotal((numSub + taxAmt).toFixed(2))
    }
  }

  const handleTaxAmountChange = (val: string) => {
    setModalTaxAmount(val)
    const numSub = parseFloat(modalSubtotal)
    const numTax = parseFloat(val)
    if (!isNaN(numSub) && !isNaN(numTax)) {
      setModalTotal((numSub + numTax).toFixed(2))
      if (numSub > 0) {
        setModalTaxRate(((numTax / numSub) * 100).toFixed(1))
      }
    }
  }

  const handleSave = async () => {
    if (!item) {
      toast.error('Please select an invoice to apply tax to.')
      return
    }

    const sub = parseFloat(modalSubtotal)
    const tax = parseFloat(modalTaxAmount)
    const tot = parseFloat(modalTotal)
    const rate = parseFloat(modalTaxRate)

    if (isNaN(sub) || sub < 0) {
      toast.error('Please enter a valid net subtotal amount.')
      return
    }

    const payload: ApplyTaxRequest = {
      subtotal: sub,
      tax_amount: !isNaN(tax) ? tax : undefined,
      total: !isNaN(tot) ? tot : undefined,
      tax_type: modalTaxType.trim() || 'GST',
      tax_rate: !isNaN(rate) ? rate : 18.0,
    }

    await onSaveTax(item.invoice_id, payload)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            Configure Invoice Tax
          </DialogTitle>
          <DialogDescription>
            Specify subtotal, tax rate, and tax type. Pre-reconciliation will match against the subtotal.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Invoice Info */}
          <div className="p-3 rounded-lg bg-muted/50 border border-border/50 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Invoice #:</span>
              <span className="font-mono font-medium text-foreground">
                {item?.invoice_number || (item ? `INV-${item.invoice_id}` : '—')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Vendor:</span>
              <span className="font-medium text-foreground">{item?.vendor_name || '—'}</span>
            </div>
          </div>

          {/* Tax Type */}
          <div className="space-y-1.5">
            <label htmlFor="tax-type-select" className="text-xs font-medium text-foreground">
              Tax Category / Type
            </label>
            <select
              id="tax-type-select"
              value={modalTaxType}
              onChange={(e) => setModalTaxType(e.target.value)}
              className="w-full h-9 px-3 rounded-md border border-input bg-background text-sm font-medium shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="GST">GST (Goods and Services Tax)</option>
              <option value="VAT">VAT (Value Added Tax)</option>
              <option value="Sales Tax">Sales Tax</option>
              <option value="Custom">Custom / Other Tax</option>
            </select>
          </div>

          {/* Net Subtotal */}
          <div className="space-y-1.5">
            <label htmlFor="net-subtotal-input" className="text-xs font-medium text-foreground flex items-center justify-between">
              <span>Net Subtotal Amount ($)</span>
              <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-normal">
                Reconciliation Match Target
              </span>
            </label>
            <div className="relative">
              <DollarSign className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="net-subtotal-input"
                type="number"
                step="0.01"
                min="0"
                value={modalSubtotal}
                onChange={(e) => handleSubtotalChange(e.target.value)}
                className="pl-8 text-sm font-mono"
                placeholder="e.g. 10000"
              />
            </div>
          </div>

          {/* Tax Rate & Tax Amount Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="tax-rate-input" className="text-xs font-medium text-foreground">Tax Rate (%)</label>
              <div className="relative">
                <Percent className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="tax-rate-input"
                  type="number"
                  step="0.1"
                  min="0"
                  value={modalTaxRate}
                  onChange={(e) => handleTaxRateChange(e.target.value)}
                  className="pl-8 text-sm font-mono"
                  placeholder="18"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tax-amount-input" className="text-xs font-medium text-foreground">Tax Amount ($)</label>
              <div className="relative">
                <DollarSign className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="tax-amount-input"
                  type="number"
                  step="0.01"
                  min="0"
                  value={modalTaxAmount}
                  onChange={(e) => handleTaxAmountChange(e.target.value)}
                  className="pl-8 text-sm font-mono"
                  placeholder="1800"
                />
              </div>
            </div>
          </div>

          {/* Total Gross Amount */}
          <div className="space-y-1.5">
            <label htmlFor="gross-total-input" className="text-xs font-medium text-foreground">
              Gross Total Invoice Amount ($)
            </label>
            <div className="relative">
              <DollarSign className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="gross-total-input"
                type="number"
                step="0.01"
                value={modalTotal}
                readOnly
                className="pl-8 text-sm font-mono bg-muted/40 font-semibold"
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Computed as Net Subtotal + Tax Amount.
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSubmitting}
            className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            {isSubmitting ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Tax Details'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
