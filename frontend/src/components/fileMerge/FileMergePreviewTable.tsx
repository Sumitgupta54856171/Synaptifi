import React from 'react'
import { FileSpreadsheet, Search } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface FileMergePreviewTableProps {
  mergeType: 'invoices' | 'bank_ledger'
  displayedRows: any[]
  filteredRowsCount: number
  totalRowsCount: number
  searchTerm: string
  onSearchChange: (value: string) => void
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
}

export const FileMergePreviewTable: React.FC<FileMergePreviewTableProps> = ({
  mergeType,
  displayedRows,
  filteredRowsCount,
  totalRowsCount,
  searchTerm,
  onSearchChange,
  currentPage,
  totalPages,
  onPageChange,
}) => {
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  const pageSize = 15

  return (
    <Card className="border-border/60 shadow-xs">
      <CardHeader className="py-3 px-5 border-b border-border/40">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            Consolidated Records Preview ({filteredRowsCount} of {totalRowsCount})
          </CardTitle>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search records or file..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-8 pl-8 text-xs bg-background"
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40 text-xs">
              <TableRow>
                <TableHead className="w-12 text-center">#</TableHead>
                {mergeType === 'invoices' ? (
                  <>
                    <TableHead>Vendor Name</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Invoice #</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Source File</TableHead>
                  </>
                ) : (
                  <>
                    <TableHead>Transaction Date</TableHead>
                    <TableHead className="text-right">Received Amount</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Reference ID</TableHead>
                    <TableHead>Source File</TableHead>
                  </>
                )}
              </TableRow>
            </TableHeader>
            <TableBody className="text-xs">
              {displayedRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                    No matching records found.
                  </TableCell>
                </TableRow>
              ) : (
                displayedRows.map((row: any, idx: number) => {
                  const globalIdx = (currentPage - 1) * pageSize + idx + 1
                  return (
                    <TableRow key={idx} className="hover:bg-muted/30">
                      <TableCell className="text-center font-mono text-muted-foreground text-[11px]">
                        {globalIdx}
                      </TableCell>

                      {mergeType === 'invoices' ? (
                        <>
                          <TableCell className="font-semibold text-foreground">
                            {row.vendor_name || 'Vendor'}
                          </TableCell>
                          <TableCell className="text-right font-mono font-medium text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(Number(row.amount) || 0)}
                          </TableCell>
                          <TableCell className="font-mono text-muted-foreground">
                            {row.due_date || '-'}
                          </TableCell>
                          <TableCell className="font-mono text-[11px]">
                            {row.invoice_number ? (
                              <Badge variant="outline" className="font-mono text-[10px] px-1 py-0">
                                {row.invoice_number}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell className="max-w-[200px] truncate text-muted-foreground" title={row.description}>
                            {row.description || '-'}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-[10px] font-normal truncate max-w-[140px]" title={row.source_file}>
                              {row.source_file}
                            </Badge>
                          </TableCell>
                        </>
                      ) : (
                        <>
                          <TableCell className="font-mono text-foreground">
                            {row.transaction_date || '-'}
                          </TableCell>
                          <TableCell className="text-right font-mono font-medium text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(Number(row.received_amount) || 0)}
                          </TableCell>
                          <TableCell className="max-w-[260px] truncate text-foreground font-medium" title={row.description}>
                            {row.description || 'Bank Transaction'}
                          </TableCell>
                          <TableCell className="font-mono text-[11px]">
                            {row.reference_id ? (
                              <Badge variant="outline" className="font-mono text-[10px] px-1 py-0">
                                {row.reference_id}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-[10px] font-normal truncate max-w-[140px]" title={row.source_file}>
                              {row.source_file}
                            </Badge>
                          </TableCell>
                        </>
                      )}
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-border/40 text-xs text-muted-foreground">
            <div>
              Page {currentPage} of {totalPages} ({filteredRowsCount} total rows)
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                className="h-7 text-xs"
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                className="h-7 text-xs"
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
