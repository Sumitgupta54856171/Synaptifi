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
import type { Company } from '../../types'

interface EditCompanyModalProps {
  open: boolean
  updating: boolean
  company: Company | null
  legalName: string
  taxId: string
  onLegalNameChange: (val: string) => void
  onTaxIdChange: (val: string) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
}

export function EditCompanyModal({
  open,
  updating,
  company,
  legalName,
  taxId,
  onLegalNameChange,
  onTaxIdChange,
  onClose,
  onSubmit,
}: EditCompanyModalProps) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Legal Entity</DialogTitle>
          <DialogDescription>
            Update legal registration details for {company?.name}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-3.5 py-2">
          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              Official Legal Name
            </label>
            <Input
              value={legalName}
              onChange={(e) => onLegalNameChange(e.target.value)}
              className="text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              Tax ID / EIN / VAT Number
            </label>
            <Input
              value={taxId}
              onChange={(e) => onTaxIdChange(e.target.value)}
              className="text-xs font-mono"
            />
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
              disabled={updating}
              className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
            >
              {updating ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
