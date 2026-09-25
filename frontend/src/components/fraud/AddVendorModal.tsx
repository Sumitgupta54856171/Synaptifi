import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import type { VendorCreate } from '../../types'

interface AddVendorModalProps {
  isOpen: boolean
  onClose: () => void
  onSaveVendor: (vendor: VendorCreate) => Promise<void> | void
}

export function AddVendorModal({ isOpen, onClose, onSaveVendor }: AddVendorModalProps) {
  const [form, setForm] = useState<VendorCreate>({
    name: '',
    official_domain: '',
    official_email: '',
    bank_name: '',
    bank_account_number: '',
    bank_routing_number: '',
    tax_id: '',
    physical_address: '',
    is_po_box: false,
    historical_avg_amount: 0,
  })

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) {
      toast.error('Vendor name is required.')
      return
    }

    await onSaveVendor(form)
    setForm({
      name: '',
      official_domain: '',
      official_email: '',
      bank_name: '',
      bank_account_number: '',
      bank_routing_number: '',
      tax_id: '',
      physical_address: '',
      is_po_box: false,
      historical_avg_amount: 0,
    })
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">Register Trusted Vendor Profile</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Define authoritative bank account, routing number, and official domain for automatic fraud verification.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 py-2">
          <div>
            <label className="text-xs font-medium text-foreground block mb-1">Vendor Name *</label>
            <Input
              placeholder="e.g. Datadog, Inc."
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="h-8 text-xs"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Official Domain</label>
              <Input
                placeholder="e.g. datadoghq.com"
                value={form.official_domain || ''}
                onChange={(e) => setForm({ ...form, official_domain: e.target.value })}
                className="h-8 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Official Email</label>
              <Input
                placeholder="billing@datadoghq.com"
                value={form.official_email || ''}
                onChange={(e) => setForm({ ...form, official_email: e.target.value })}
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Verified Bank Account #</label>
              <Input
                placeholder="e.g. 1234567890"
                value={form.bank_account_number || ''}
                onChange={(e) => setForm({ ...form, bank_account_number: e.target.value })}
                className="h-8 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Routing Number / IFSC</label>
              <Input
                placeholder="e.g. 121000358"
                value={form.bank_routing_number || ''}
                onChange={(e) => setForm({ ...form, bank_routing_number: e.target.value })}
                className="h-8 text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Tax ID (EIN / GSTIN / VAT)</label>
              <Input
                placeholder="e.g. 27-0402128"
                value={form.tax_id || ''}
                onChange={(e) => setForm({ ...form, tax_id: e.target.value })}
                className="h-8 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">6M Historical Avg ($)</label>
              <Input
                type="number"
                placeholder="3000"
                value={form.historical_avg_amount || ''}
                onChange={(e) => setForm({ ...form, historical_avg_amount: parseFloat(e.target.value) || 0 })}
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-foreground block mb-1">Physical Street Address</label>
            <Input
              placeholder="101 Townsend St, San Francisco, CA 94107"
              value={form.physical_address || ''}
              onChange={(e) => setForm({ ...form, physical_address: e.target.value })}
              className="h-8 text-xs"
            />
          </div>

          <DialogFooter className="pt-3">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white">
              Save Vendor
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
