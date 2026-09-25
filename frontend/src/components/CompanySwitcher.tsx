import { useEffect, useState } from 'react'
import {
  Building2,
  ChevronDown,
  Plus,
  Check,
  Loader2,
} from 'lucide-react'
import { fetchCompanies, createCompany } from '../services/api'
import type { Company } from '../types'
import { store } from '../store'
import { setActiveCompany as reduxSetActiveCompany, setCompanies as reduxSetCompanies } from '../store/slices/companySlice'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface CompanySwitcherProps {
  collapsed?: boolean
  onCompanyChange?: (company: Company) => void
}

export function CompanySwitcher({ collapsed = false, onCompanyChange }: CompanySwitcherProps) {
  const [companies, setCompanies] = useState<Company[]>([])
  const [activeCompany, setActiveCompany] = useState<Company | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false)
  const [maxCompanies, setMaxCompanies] = useState<number>(10)

  // Create Company Modal State
  const [modalOpen, setModalOpen] = useState<boolean>(false)
  const [creating, setCreating] = useState<boolean>(false)
  const [newName, setNewName] = useState('')
  const [newLegalName, setNewLegalName] = useState('')
  const [newCurrency, setNewCurrency] = useState('USD')
  const [newCountry, setNewCountry] = useState('United States')

  const loadCompanies = async () => {
    try {
      setLoading(true)
      const res = await fetchCompanies()
      setCompanies(res.items || [])
      setMaxCompanies(res.max_companies || 10)
      store.dispatch(reduxSetCompanies({ items: res.items || [], maxCompanies: res.max_companies || 10 }))

      const storedId = localStorage.getItem('synaptifi_active_company_id')
      let selected = res.items.find((c) => String(c.id) === storedId)
      if (!selected && res.items.length > 0) {
        selected = res.items.find((c) => c.is_default) || res.items[0]
      }

      if (selected) {
        setActiveCompany(selected)
        store.dispatch(reduxSetActiveCompany(selected))
        localStorage.setItem('synaptifi_active_company_id', String(selected.id))
        onCompanyChange?.(selected)
      }
    } catch (err: any) {
      console.warn('Failed to load companies:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCompanies()
  }, [])

  const handleSelectCompany = (company: Company) => {
    setActiveCompany(company)
    store.dispatch(reduxSetActiveCompany(company))
    localStorage.setItem('synaptifi_active_company_id', String(company.id))
    setDropdownOpen(false)
    toast.success(`Switched active context to ${company.name}`)
    onCompanyChange?.(company)
    // Refresh page data so queries pick up new X-Company-ID header
    window.location.reload()
  }

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) {
      toast.error('Company name is required')
      return
    }

    try {
      setCreating(true)
      const created = await createCompany({
        name: newName.trim(),
        legal_name: newLegalName.trim() || undefined,
        currency: newCurrency.trim().toUpperCase(),
        country: newCountry.trim(),
      })
      toast.success('Legal Entity Created', {
        description: `${created.name} is now ready and linked to your organization.`,
      })
      setModalOpen(false)
      setNewName('')
      setNewLegalName('')
      await loadCompanies()
      handleSelectCompany(created)
    } catch (err: any) {
      toast.error(err.message || 'Failed to create legal entity')
    } finally {
      setCreating(false)
    }
  }

  if (collapsed) {
    return (
      <div className="flex justify-center py-2">
        <button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          title={activeCompany ? `Active Company: ${activeCompany.name}` : 'Company Entities'}
          className="h-9 w-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center hover:bg-indigo-100 transition shadow-xs"
        >
          <Building2 className="h-4 w-4" />
        </button>
      </div>
    )
  }

  return (
    <div className="relative px-3 py-2">
      {/* Current Selection Trigger */}
      <button
        onClick={() => setDropdownOpen(!dropdownOpen)}
        className="w-full flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-100/90 dark:bg-zinc-900 border border-border/80 hover:border-indigo-400 dark:hover:border-indigo-600 transition text-left group shadow-2xs"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-700 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Building2 className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-foreground truncate">
                {loading ? 'Loading entity...' : activeCompany?.name || 'Select Entity'}
              </span>
              {activeCompany && (
                <Badge variant="outline" className="text-[9px] px-1 py-0 h-4 uppercase font-mono tracking-wider">
                  {activeCompany.currency}
                </Badge>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground truncate">
              {companies.length} of {maxCompanies} Entities
            </p>
          </div>
        </div>
        <ChevronDown className={cn('h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform', dropdownOpen && 'rotate-180')} />
      </button>

      {/* Popover Dropdown Menu */}
      {dropdownOpen && (
        <div className="absolute left-3 right-3 top-full mt-1.5 z-50 bg-popover text-popover-foreground border border-border rounded-xl shadow-xl p-1.5 space-y-1 animate-in fade-in-50 zoom-in-95">
          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Legal Entities ({companies.length}/{maxCompanies})
          </div>

          <div className="max-h-48 overflow-y-auto space-y-0.5">
            {companies.map((c) => {
              const isSelected = activeCompany?.id === c.id
              return (
                <button
                  key={c.id}
                  onClick={() => handleSelectCompany(c)}
                  className={cn(
                    'w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition text-left',
                    isSelected
                      ? 'bg-indigo-50 text-indigo-700 font-semibold dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'hover:bg-muted text-foreground'
                  )}
                >
                  <div className="min-w-0 flex-1 pr-2">
                    <div className="truncate font-medium">{c.name}</div>
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <span>{c.currency}</span>
                      {c.is_default && <span>• Default</span>}
                    </div>
                  </div>
                  {isSelected && <Check className="h-3.5 w-3.5 text-indigo-600 shrink-0" />}
                </button>
              )
            })}
          </div>

          <div className="pt-1 border-t border-border/80">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setDropdownOpen(false)
                setModalOpen(true)
              }}
              disabled={companies.length >= maxCompanies}
              className="w-full justify-start text-xs text-indigo-600 dark:text-indigo-400 font-medium h-8 px-2"
            >
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              {companies.length >= maxCompanies ? 'Limit Reached (Max 10)' : 'Register New Company'}
            </Button>
          </div>
        </div>
      )}

      {/* Register New Company Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-indigo-600" />
              Register Legal Entity
            </DialogTitle>
            <DialogDescription>
              Add an independent company subsidiary under your organization (Max {maxCompanies} entities).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateCompany} className="space-y-3.5 py-2">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Company Display Name *</label>
              <Input
                placeholder="e.g. Acme Americas LLC"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
                className="text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Official Legal Name</label>
              <Input
                placeholder="e.g. Acme Operations Incorporated"
                value={newLegalName}
                onChange={(e) => setNewLegalName(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Operating Currency</label>
                <select
                  value={newCurrency}
                  onChange={(e) => setNewCurrency(e.target.value)}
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
                <label className="text-xs font-medium text-foreground block mb-1">Country Jurisdiction</label>
                <Input
                  value={newCountry}
                  onChange={(e) => setNewCountry(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>

            <DialogFooter className="pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={creating}
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {creating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    Creating Entity...
                  </>
                ) : (
                  'Create Company'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
