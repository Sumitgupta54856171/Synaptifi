import { Link } from 'react-router-dom'
import { RefreshCw, TrendingUp, FileText, Bot } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'

interface DashboardHeaderProps {
  loading: boolean
  onRefresh: () => void
}

export function DashboardHeader({ loading, onRefresh }: DashboardHeaderProps) {
  const secondary = buttonVariants({ variant: 'outline' })
  return (
    <header className="overview">
      <h1>Financial overview</h1>
      <p>Track invoices, payments and exceptions.</p>
      <div className="overview-actions">
        <Link className={buttonVariants()} to="/reconciliation"><Bot />AI reconciliation</Link>
        <Link className={secondary} to="/cash-flow"><TrendingUp />Cash flow</Link>
        <Link className={secondary} to="/invoices"><FileText />Invoices</Link>
        <Button variant="outline" onClick={onRefresh} disabled={loading}>
          <RefreshCw className={loading ? 'animate-spin' : ''} />Refresh
        </Button>
      </div>
    </header>
  )
}
