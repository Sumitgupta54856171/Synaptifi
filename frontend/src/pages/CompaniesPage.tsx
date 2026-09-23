import { useEffect, useState } from 'react'
import {
  Building2,
  Plus,
  CheckCircle2,
  Globe,
  Trash2,
  Edit2,
  Loader2,
  ShieldCheck,
} from 'lucide-react'
import {
  fetchCompanies,
  createCompany,
  updateCompany,
  deleteCompany,
} from '../services/api'
import type { Company } from '../types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

export function CompaniesPage() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [maxCompanies, setMaxCompanies] = useState<number>(10)
  const [activeCompanyId, setActiveCompanyId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  // Create Modal
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [legalName, setLegalName] = useState('')
  const [taxId, setTaxId] = useState('')
  const [currency, setCurrency] = useState('USD')
  const [country, setCountry] = useState('United States')
  const [fiscalStart, setFiscalStart] = useState('01-01')

  // Edit Modal
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editingCompany, setEditingCompany] = useState<Company | null>(null)
  const [editLegalName, setEditLegalName] = useState('')
  const [editTaxId, setEditTaxId] = useState('')
  const [updating, setUpdating] = useState(false)

  const loadCompanies = async () => {
    try {
      setLoading(true)
      const res = await fetchCompanies()
      setCompanies(res.items || [])
      setMaxCompanies(res.max_companies || 10)

      const storedId = localStorage.getItem('synaptifi_active_company_id')
      if (storedId) {
        setActiveCompanyId(Number(storedId))
      } else if (res.items.length > 0) {
        const def = res.items.find((c) => c.is_default) || res.items[0]
        setActiveCompanyId(def.id)
        localStorage.setItem('synaptifi_active_company_id', String(def.id))
      }
    } catch (err: any) {
      toast.error('Failed to load companies: ' + (err.message || 'Unknown error'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCompanies()
  }, [])

  const handleSetActive = (company: Company) => {
    setActiveCompanyId(company.id)
    localStorage.setItem('synaptifi_active_company_id', String(company.id))
    toast.success(`Active context switched to ${company.name}`, {
      description: 'All invoices, ledgers, and reconciliation views will now scope to this entity.',
    })
    window.location.reload()
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast.error('Company name is required')
      return
    }

    try {
      setCreating(true)
      const created = await createCompany({
        name: name.trim(),
        legal_name: legalName.trim() || undefined,
        tax_id: taxId.trim() || undefined,
        currency: currency.trim().toUpperCase(),
        country: country.trim(),
        fiscal_year_start: fiscalStart.trim(),
      })
      toast.success('Legal Entity Created', {
        description: `${created.name} registered under organization successfully.`,
      })
      setCreateModalOpen(false)
      setName('')
      setLegalName('')
      setTaxId('')
      await loadCompanies()
      handleSetActive(created)
    } catch (err: any) {
      toast.error(err.message || 'Failed to create legal entity')
    } finally {
      setCreating(false)
    }
  }

  const handleOpenEdit = (comp: Company) => {
    setEditingCompany(comp)
    setEditLegalName(comp.legal_name || '')
    setEditTaxId(comp.tax_id || '')
    setEditModalOpen(true)
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingCompany) return

    try {
      setUpdating(true)
      await updateCompany(editingCompany.id, {
        legal_name: editLegalName.trim() || undefined,
        tax_id: editTaxId.trim() || undefined,
      })
      toast.success('Company updated successfully')
      setEditModalOpen(false)
      await loadCompanies()
    } catch (err: any) {
      toast.error(err.message || 'Failed to update company')
    } finally {
      setUpdating(false)
    }
  }

  const handleDelete = async (comp: Company) => {
    if (comp.is_default) {
      toast.error('Cannot delete default organization entity')
      return
    }
    if (!confirm(`Are you sure you want to deactivate and remove ${comp.name}?`)) {
      return
    }

    try {
      await deleteCompany(comp.id)
      toast.success(`${comp.name} removed successfully`)
      if (activeCompanyId === comp.id) {
        const remaining = companies.filter((c) => c.id !== comp.id)
        if (remaining.length > 0) {
          handleSetActive(remaining[0])
        }
      } else {
        await loadCompanies()
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to remove entity')
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                Legal Entities & Multi-Company
              </h1>
              <p className="text-xs text-muted-foreground">
                Manage independent corporate entities, reporting currencies, and company isolation.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            onClick={() => setCreateModalOpen(true)}
            disabled={companies.length >= maxCompanies}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs h-9 shadow-xs"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Register Legal Entity
          </Button>
        </div>
      </div>

      {/* Quota & Plan Status Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
              <span>Entity Quota</span>
              <Badge variant="outline" className="text-[10px] font-mono">
                {companies.length} / {maxCompanies} Max
              </Badge>
            </div>
            <div className="w-full bg-muted rounded-full h-2 mt-2 overflow-hidden">
              <div
                className="bg-indigo-600 h-2 rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, (companies.length / maxCompanies) * 100)}%`,
                }}
              />
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground mt-3">
            {maxCompanies >= 10
              ? 'SynaptiFi Business plan allows up to 10 legal entities.'
              : 'Upgrade to Business plan ($300/mo) to unlock up to 10 legal entities.'}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-foreground">
              Strict Multi-Tenant Isolation
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Invoices, bank transactions, and ledger entries are isolated per company with IDOR/BOLA enforcement.
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Globe className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-foreground">
              Multi-Currency Support
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Each legal subsidiary operates under its native ISO currency with independent fiscal calendars.
            </p>
          </div>
        </div>
      </div>

      {/* Companies List Table */}
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-border/80 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">Configured Legal Entities</h3>
            <p className="text-xs text-muted-foreground">
              Switching active entity updates your current financial workspace session.
            </p>
          </div>
          <Badge variant="secondary" className="text-xs font-medium">
            {companies.length} Active {companies.length === 1 ? 'Entity' : 'Entities'}
          </Badge>
        </div>

        {loading ? (
          <div className="p-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
            <p className="text-xs">Loading legal entities...</p>
          </div>
        ) : companies.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground space-y-3">
            <Building2 className="h-10 w-10 mx-auto opacity-40" />
            <p className="text-sm">No legal entities found.</p>
            <Button
              size="sm"
              onClick={() => setCreateModalOpen(true)}
              className="bg-indigo-600 text-white text-xs"
            >
              Create Your First Entity
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border/80 bg-muted/40 text-muted-foreground font-semibold">
                  <th className="py-3 px-4">Entity Name & Details</th>
                  <th className="py-3 px-4">Currency</th>
                  <th className="py-3 px-4">Jurisdiction</th>
                  <th className="py-3 px-4">Tax / EIN ID</th>
                  <th className="py-3 px-4">Workspace Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {companies.map((comp) => {
                  const isActive = activeCompanyId === comp.id
                  return (
                    <tr
                      key={comp.id}
                      className={cn(
                        'hover:bg-muted/30 transition-colors',
                        isActive && 'bg-indigo-50/40 dark:bg-indigo-950/20'
                      )}
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={cn(
                              'h-8 w-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0',
                              isActive
                                ? 'bg-indigo-600 text-white shadow-xs'
                                : 'bg-muted text-muted-foreground'
                            )}
                          >
                            {comp.name.substring(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                              {comp.name}
                              {comp.is_default && (
                                <Badge
                                  variant="secondary"
                                  className="text-[9px] px-1.5 py-0 uppercase"
                                >
                                  Primary / Default
                                </Badge>
                              )}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {comp.legal_name || 'Legal name not specified'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-mono font-medium">
                        <Badge variant="outline" className="text-[10px]">
                          {comp.currency}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 text-foreground">
                        {comp.country || 'Global'}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-muted-foreground">
                        {comp.tax_id || '—'}
                      </td>

                      <td className="py-3.5 px-4">
                        {isActive ? (
                          <Badge className="bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1 text-[10px] font-medium">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            Active Context
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] text-muted-foreground">
                            Standby
                          </Badge>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {!isActive && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleSetActive(comp)}
                              className="h-7 text-[11px] px-2.5 font-medium hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/60"
                            >
                              Switch Context
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenEdit(comp)}
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                            title="Edit Entity Details"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          {!comp.is_default && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(comp)}
                              className="h-7 w-7 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Delete Entity"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Register Entity Dialog */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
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

          <form onSubmit={handleCreate} className="space-y-3.5 py-2">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Company Display Name *
              </label>
              <Input
                placeholder="e.g. Acme EMEA Operations"
                value={name}
                onChange={(e) => setName(e.target.value)}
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
                onChange={(e) => setLegalName(e.target.value)}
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
                  onChange={(e) => setCurrency(e.target.value)}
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
                  onChange={(e) => setCountry(e.target.value)}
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
                  onChange={(e) => setTaxId(e.target.value)}
                  className="text-xs font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Fiscal Year Start (MM-DD)
                </label>
                <Input
                  value={fiscalStart}
                  onChange={(e) => setFiscalStart(e.target.value)}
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
                onClick={() => setCreateModalOpen(false)}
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

      {/* Edit Entity Dialog */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Legal Entity</DialogTitle>
            <DialogDescription>
              Update legal registration details for {editingCompany?.name}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUpdate} className="space-y-3.5 py-2">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Official Legal Name
              </label>
              <Input
                value={editLegalName}
                onChange={(e) => setEditLegalName(e.target.value)}
                className="text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Tax ID / EIN / VAT Number
              </label>
              <Input
                value={editTaxId}
                onChange={(e) => setEditTaxId(e.target.value)}
                className="text-xs font-mono"
              />
            </div>

            <DialogFooter className="pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={updating}
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {updating ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
