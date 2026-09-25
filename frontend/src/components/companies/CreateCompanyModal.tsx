import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Building2, Loader2 } from 'lucide-react'

interface CreateCompanyModalProps {
  open: boolean
  creating: boolean
  name: string
  legalName: string
  taxId: string
  currency: string
  country: string
  fiscalStart: string
  onNameChange: (val: string) => void
  onLegalNameChange: (val: string) => void
  onTaxIdChange: (val: string) => void
  onCurrencyChange: (val: string) => void
  onCountryChange: (val: string) => void
  onFiscalStartChange: (val: string) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
}

export function CreateCompanyModal({
  open,
  creating,
  name,
  legalName,
  taxId,
  currency,
  country,
  fiscalStart,
  onNameChange,
  onLegalNameChange,
  onTaxIdChange,
  onCurrencyChange,
  onCountryChange,
  onFiscalStartChange,
  onClose,
  onSubmit,
}: CreateCompanyModalProps) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-indigo-600" />
            Register Legal Entity
          </DialogTitle>
          <DialogDescription>
            Create an independent subsidiary entity with isolated ledger and invoice scoping.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-3.5 py-2">
          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              Company Display Name *
            </label>
            <Input
              placeholder="e.g. Acme EMEA Operations"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              required
              className="text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              Official Legal Entity Name
            </label>
            <Input
              placeholder="e.g. Acme Europe B.V."
              value={legalName}
              onChange={(e) => onLegalNameChange(e.target.value)}
              className="text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Operating Currency
              </label>
              <select
                value={currency}
                onChange={(e) => onCurrencyChange(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="CAD">CAD ($)</option>
                <option value="INR">INR (₹)</option>
                <option value="SGD">SGD ($)</option>
                <option value="AUD">AUD ($)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Jurisdiction / Country
              </label>
              <Input
                value={country}
                onChange={(e) => onCountryChange(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Tax ID / EIN / VAT
              </label>
              <Input
                placeholder="e.g. NL847291823B01"
                value={taxId}
                onChange={(e) => onTaxIdChange(e.target.value)}
                className="text-xs font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Fiscal Year Start (MM-DD)
              </label>
              <Input
                value={fiscalStart}
                onChange={(e) => onFiscalStartChange(e.target.value)}
                placeholder="01-01"
                className="text-xs font-mono"
              />
            </div>
          </div>

          <DialogFooter className="pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={creating}
              className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
            >
              {creating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  Registering...
                </>
              ) : (
                'Register Entity'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
