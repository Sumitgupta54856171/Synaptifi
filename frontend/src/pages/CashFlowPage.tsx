import { useState, useMemo } from 'react'
import { toast } from '@/components/ui/sonner'
import {
  useCashFlowAnalytics,
  useExplainCashFlowMutation,
} from '../hooks/useCashFlow'
import {
  CashFlowHeader,
  CashFlowControls,
  CashFlowMetricCards,
  CashFlowNavigationTabs,
  ForecastVisualsTab,
  TreasuryScheduleTab,
  ClassificationTab,
  VarianceTab,
  LiquidityRisksTab,
  AiCfoTab,
  CashFlowDrilldownModal,
  type CashFlowTabKey,
} from '../components/cashflow'
import type {
  CashFlowForecastPoint,
  WeeklyCashFlowSummary,
  CashFlowExplainResponse,
} from '../types'

export function CashFlowPage() {
  const [forecastHorizon, setForecastHorizon] = useState<'30' | '60' | '90' | '13w'>('30')
  const [consolidated, setConsolidated] = useState(false)
  const [scenario, setScenario] = useState<'base' | 'conservative' | 'stress' | 'optimistic'>('base')
  const [activeTab, setActiveTab] = useState<CashFlowTabKey>('forecast')

  // Drill-down Modal State
  const [drilldownPoint, setDrilldownPoint] = useState<CashFlowForecastPoint | null>(null)
  const [drilldownWeek, setDrilldownWeek] = useState<WeeklyCashFlowSummary | null>(null)

  // AI CFO Interactive Q&A State
  const [aiQuery, setAiQuery] = useState('')
  const [aiResponse, setAiResponse] = useState<CashFlowExplainResponse | null>(null)

  const is13w = forecastHorizon === '13w'
  const days = is13w ? 91 : parseInt(forecastHorizon, 10)
  const mode = is13w ? '13w' : 'daily'

  const {
    data,
    isLoading: loading,
    isFetching: refreshing,
    refetch,
  } = useCashFlowAnalytics({
    forecastDays: days,
    forecastMode: mode,
    scenario,
    consolidated,
  })

  const explainMutation = useExplainCashFlowMutation()

  const handleRunAiExplain = (customQuery?: string) => {
    const q = customQuery || aiQuery
    if (!q.trim()) return
    explainMutation.mutate(
      {
        query: q,
        horizon_days: days,
        scenario,
      },
      {
        onSuccess: (res) => {
          setAiResponse(res)
        },
      }
    )
  }

  const handleExport = () => {
    if (!data) return
    const exportPayload = {
      exported_at: new Date().toISOString(),
      company: data.company_name,
      currency: data.currency,
      forecast_horizon_days: data.forecast_days,
      forecast_mode: data.forecast_mode,
      scenario: data.scenario,
      scenario_assumptions: data.scenario_assumptions,
      metrics: data.metrics,
      forecast_summary: data.forecast,
      weekly_forecast: data.weekly_forecast,
      variance_analysis: data.variance_analysis,
      accuracy_metrics: data.accuracy_metrics,
      anomalies: data.anomalies,
      ap_aging: data.ap_aging,
      ar_aging: data.ar_aging,
      data_quality: data.data_quality,
    }
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `synaptifi_cash_flow_${data.forecast_mode || 'daily'}_${data.scenario}_${new Date()
      .toISOString()
      .slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    toast.success('Forecast Exported', {
      description: 'Cash Flow Intelligence audit report downloaded as JSON.',
    })
  }

  // Weekly movements for bar chart
  const weeklyMovements = useMemo(() => {
    if (!data || !data.forecast) return []
    const weeks: Array<{
      name: string
      inflow: number
      outflow: number
      net: number
    }> = []

    const forecastWithoutDayZero = data.forecast.slice(1)
    const chunkSize = 7

    for (let i = 0; i < forecastWithoutDayZero.length; i += chunkSize) {
      const chunk = forecastWithoutDayZero.slice(i, i + chunkSize)
      const weekNumber = Math.floor(i / chunkSize) + 1
      const sumInflow = chunk.reduce((acc, curr) => acc + curr.projected_inflows, 0)
      const sumOutflow = chunk.reduce((acc, curr) => acc + curr.projected_outflows, 0)
      weeks.push({
        name: `W${weekNumber}`,
        inflow: Math.round(sumInflow),
        outflow: Math.round(sumOutflow),
        net: Math.round(sumInflow - sumOutflow),
      })
    }
    return weeks
  }, [data])

  const currency = data?.currency || 'USD'

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Header & Entity Control Bar */}
      <CashFlowHeader
        consolidated={consolidated}
        loading={loading}
        refreshing={refreshing}
        hasData={!!data}
        onToggleConsolidated={() => setConsolidated(!consolidated)}
        onExport={handleExport}
        onRefresh={() => refetch()}
      />

      {/* Control Strip: Forecast Horizon & Driver-Based Scenarios */}
      <CashFlowControls
        forecastHorizon={forecastHorizon}
        scenario={scenario}
        scenarioAssumptions={data?.scenario_assumptions}
        currency={currency}
        onHorizonChange={setForecastHorizon}
        onScenarioChange={setScenario}
      />

      {/* TOP METRIC CARDS */}
      <CashFlowMetricCards
        metrics={data?.metrics}
        cashBufferConfig={data?.cash_buffer_config}
        dataQuality={data?.data_quality}
        currency={currency}
        forecastMode={data?.forecast_mode}
        forecastDays={data?.forecast_days}
        scenario={scenario}
      />

      {/* NAVIGATION TABS */}
      <CashFlowNavigationTabs
        activeTab={activeTab}
        anomaliesCount={data?.anomalies?.length ?? 0}
        onTabChange={setActiveTab}
      />

      {/* TAB CONTENT */}
      {activeTab === 'forecast' && (
        <ForecastVisualsTab
          forecast={data?.forecast || []}
          weeklyMovements={weeklyMovements}
          forecastMode={data?.forecast_mode}
          forecastDays={data?.forecast_days}
          currency={currency}
          cashBufferConfig={data?.cash_buffer_config}
          onSelectPoint={setDrilldownPoint}
        />
      )}

      {activeTab === '13w_table' && (
        <TreasuryScheduleTab
          weeklyForecast={data?.weekly_forecast || []}
          currency={currency}
          onDrilldownWeek={setDrilldownWeek}
        />
      )}

      {activeTab === 'classification' && (
        <ClassificationTab
          categoryBreakdown={data?.category_breakdown || []}
          currency={currency}
        />
      )}

      {activeTab === 'variance' && (
        <VarianceTab
          varianceAnalysis={data?.variance_analysis || []}
          accuracyMetrics={data?.accuracy_metrics}
          currency={currency}
        />
      )}

      {activeTab === 'risks' && (
        <LiquidityRisksTab
          anomalies={data?.anomalies || []}
          currency={currency}
        />
      )}

      {activeTab === 'ai_cfo' && (
        <AiCfoTab
          aiQuery={aiQuery}
          aiLoading={explainMutation.isPending}
          aiResponse={aiResponse}
          currency={currency}
          onAiQueryChange={setAiQuery}
          onRunAiExplain={handleRunAiExplain}
        />
      )}

      {/* DRILL-DOWN MODALS */}
      <CashFlowDrilldownModal
        drilldownPoint={drilldownPoint}
        drilldownWeek={drilldownWeek}
        currency={currency}
        onClosePoint={() => setDrilldownPoint(null)}
        onCloseWeek={() => setDrilldownWeek(null)}
      />
    </div>
  )
}
