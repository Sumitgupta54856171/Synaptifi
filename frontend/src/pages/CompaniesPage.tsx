import { useEffect, useState } from 'react'
import {
  useCompanies,
  useCreateCompanyMutation,
  useUpdateCompanyMutation,
  useDeleteCompanyMutation,
} from '../hooks/useCompaniesManagement'
import {
  CompaniesHeader,
  CompaniesQuotaCards,
  CompaniesTable,
  CreateCompanyModal,
  EditCompanyModal,
} from '../components/companies'
import type { Company } from '../types'
import { toast } from 'sonner'

export function CompaniesPage() {
  const { data: companiesData, isLoading: loading } = useCompanies()
  const createMutation = useCreateCompanyMutation()
  const updateMutation = useUpdateCompanyMutation()
  const deleteMutation = useDeleteCompanyMutation()

  const companies = companiesData?.items || []
  const maxCompanies = companiesData?.max_companies || 10

  const [activeCompanyId, setActiveCompanyId] = useState<number | null>(() => {
    const stored = typeof window !== 'undefined' ? localStorage.getItem('synaptifi_active_company_id') : null
    return stored ? Number(stored) : null
  })

  // Set default active if not set
  useEffect(() => {
    if (!activeCompanyId && companies.length > 0) {
      const def = companies.find((c) => c.is_default) || companies[0]
      setActiveCompanyId(def.id)
      localStorage.setItem('synaptifi_active_company_id', String(def.id))
    }
  }, [companies, activeCompanyId])

  // Create Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [name, setName] = useState('')
  const [legalName, setLegalName] = useState('')
  const [taxId, setTaxId] = useState('')
  const [currency, setCurrency] = useState('USD')
  const [country, setCountry] = useState('United States')
  const [fiscalStart, setFiscalStart] = useState('01-01')

  // Edit Modal State
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editingCompany, setEditingCompany] = useState<Company | null>(null)
  const [editLegalName, setEditLegalName] = useState('')
  const [editTaxId, setEditTaxId] = useState('')

  const handleSetActive = (company: Company) => {
    setActiveCompanyId(company.id)
    localStorage.setItem('synaptifi_active_company_id', String(company.id))
    toast.success(`Active context switched to ${company.name}`, {
      description: 'All invoices, ledgers, and reconciliation views will now scope to this entity.',
    })
    window.location.reload()
  }

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast.error('Company name is required')
      return
    }

    createMutation.mutate(
      {
        name: name.trim(),
        legal_name: legalName.trim() || undefined,
        tax_id: taxId.trim() || undefined,
        currency: currency.trim().toUpperCase(),
        country: country.trim(),
        fiscal_year_start: fiscalStart.trim(),
      },
      {
        onSuccess: (created) => {
          setCreateModalOpen(false)
          setName('')
          setLegalName('')
          setTaxId('')
          handleSetActive(created)
        },
      }
    )
  }

  const handleOpenEdit = (comp: Company) => {
    setEditingCompany(comp)
    setEditLegalName(comp.legal_name || '')
    setEditTaxId(comp.tax_id || '')
    setEditModalOpen(true)
  }

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingCompany) return

    updateMutation.mutate(
      {
        id: editingCompany.id,
        data: {
          legal_name: editLegalName.trim() || undefined,
          tax_id: editTaxId.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          setEditModalOpen(false)
        },
      }
    )
  }

  const handleDelete = (comp: Company) => {
    if (comp.is_default) {
      toast.error('Cannot delete default organization entity')
      return
    }
    if (!confirm(`Are you sure you want to deactivate and remove ${comp.name}?`)) {
      return
    }

    deleteMutation.mutate(comp.id, {
      onSuccess: () => {
        if (activeCompanyId === comp.id) {
          const remaining = companies.filter((c) => c.id !== comp.id)
          if (remaining.length > 0) {
            handleSetActive(remaining[0])
          }
        }
      },
    })
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Header */}
      <CompaniesHeader
        canCreate={companies.length < maxCompanies}
        onOpenCreate={() => setCreateModalOpen(true)}
      />

      {/* Quota & Plan Status Card */}
      <CompaniesQuotaCards
        currentCount={companies.length}
        maxCompanies={maxCompanies}
      />

      {/* Companies List Table */}
      <CompaniesTable
        companies={companies}
        activeCompanyId={activeCompanyId}
        loading={loading}
        onSetActive={handleSetActive}
        onOpenEdit={handleOpenEdit}
        onDelete={handleDelete}
        onOpenCreate={() => setCreateModalOpen(true)}
      />

      {/* Register Entity Dialog */}
      <CreateCompanyModal
        open={createModalOpen}
        creating={createMutation.isPending}
        name={name}
        legalName={legalName}
        taxId={taxId}
        currency={currency}
        country={country}
        fiscalStart={fiscalStart}
        onNameChange={setName}
        onLegalNameChange={setLegalName}
        onTaxIdChange={setTaxId}
        onCurrencyChange={setCurrency}
        onCountryChange={setCountry}
        onFiscalStartChange={setFiscalStart}
        onClose={() => setCreateModalOpen(false)}
        onSubmit={handleCreate}
      />

      {/* Edit Entity Dialog */}
      <EditCompanyModal
        open={editModalOpen}
        updating={updateMutation.isPending}
        company={editingCompany}
        legalName={editLegalName}
        taxId={editTaxId}
        onLegalNameChange={setEditLegalName}
        onTaxIdChange={setEditTaxId}
        onClose={() => setEditModalOpen(false)}
        onSubmit={handleUpdate}
      />
    </div>
  )
}
