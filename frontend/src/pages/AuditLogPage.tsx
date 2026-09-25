import { useState, useMemo } from 'react'
import {
  useAuditLogs,
  useAuditCompanies,
} from '../hooks/useAuditLogs'
import {
  AuditLogHeader,
  AuditLogMetrics,
  AuditLogFilters,
  AuditLogTable,
  AuditLogDetailModal,
} from '../components/auditLog'
import type { AuditLogItem } from '../types'

export function AuditLogPage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [resourceFilter, setResourceFilter] = useState('ALL')
  const [companyFilter, setCompanyFilter] = useState<string>('ALL')
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null)

  const queryParams = useMemo(() => {
    const params: { resource_type?: string; company_id?: number } = {}
    if (resourceFilter !== 'ALL') params.resource_type = resourceFilter
    if (companyFilter !== 'ALL') params.company_id = Number(companyFilter)
    return params
  }, [resourceFilter, companyFilter])

  const { data: logsData, isLoading: loadingLogs, refetch: refetchLogs } = useAuditLogs(queryParams)
  const { data: companiesData, refetch: refetchCompanies } = useAuditCompanies()

  const logs = logsData?.items || []
  const companies = companiesData?.items || []

  const handleRefresh = () => {
    refetchLogs()
    refetchCompanies()
  }

  const filteredLogs = useMemo(() => {
    if (!searchTerm) return logs
    const term = searchTerm.toLowerCase()
    return logs.filter((log) => {
      const emailMatch = (log.user_email || '').toLowerCase().includes(term)
      const actionMatch = log.action.toLowerCase().includes(term)
      const resourceMatch = log.resource_type.toLowerCase().includes(term)
      return emailMatch || actionMatch || resourceMatch
    })
  }, [logs, searchTerm])

  return (
    <div className="workspace-page space-y-6 max-w-6xl mx-auto">
      {/* Top Header */}
      <AuditLogHeader loading={loadingLogs} onRefresh={handleRefresh} />

      {/* Metrics Row */}
      <AuditLogMetrics totalEvents={logs.length} totalCompanies={companies.length} />

      {/* Filter Bar */}
      <AuditLogFilters
        searchTerm={searchTerm}
        resourceFilter={resourceFilter}
        companyFilter={companyFilter}
        companies={companies}
        onSearchTermChange={setSearchTerm}
        onResourceFilterChange={setResourceFilter}
        onCompanyFilterChange={setCompanyFilter}
      />

      {/* Audit Log Table */}
      <AuditLogTable
        logs={filteredLogs}
        loading={loadingLogs}
        onSelectLog={setSelectedLog}
      />

      {/* Details Dialog */}
      <AuditLogDetailModal
        selectedLog={selectedLog}
        onClose={() => setSelectedLog(null)}
      />
    </div>
  )
}
