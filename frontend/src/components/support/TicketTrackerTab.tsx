import React, { useState } from 'react'
import {
  LifeBuoy,
  Paperclip,
  Clock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ExternalLink,
  Bot,
  User,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { CleanTextDisplay } from './cleanSupportText'
import { getTicketAttachmentUrl } from '../../services/api'
import type { SupportTicketListResponse } from '../../types'

interface TicketTrackerTabProps {
  ticketsData: SupportTicketListResponse | null | undefined
  ticketsLoading: boolean
  onRefresh: () => void
  onSwitchToTicket: () => void
}

export const TicketTrackerTab: React.FC<TicketTrackerTabProps> = ({
  ticketsData,
  ticketsLoading,
  onRefresh,
  onSwitchToTicket,
}) => {
  const [expandedTicketId, setExpandedTicketId] = useState<number | null>(null)
  const [ticketFilter, setTicketFilter] = useState<'all' | 'open' | 'resolved'>('all')

  const filteredTickets = (ticketsData?.items || []).filter((t) => {
    if (ticketFilter === 'open') return t.status === 'open' || t.status === 'in_progress'
    if (ticketFilter === 'resolved') return t.status === 'resolved' || t.status === 'closed'
    return true
  })

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="border-slate-200 shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs text-slate-500 font-medium">Total Tickets</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {ticketsData?.total_count ?? 0}
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs text-slate-500 font-medium">Open & Active</div>
            <div className="text-2xl font-bold text-amber-600 mt-1">
              {ticketsData?.open_count ?? 0}
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs text-slate-500 font-medium">24h SLA Tickets</div>
            <div className="text-2xl font-bold text-indigo-600 mt-1">
              {ticketsData?.sla_24h_count ?? 0}
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs text-slate-500 font-medium">48h SLA Tickets</div>
            <div className="text-2xl font-bold text-slate-700 mt-1">
              {ticketsData?.sla_48h_count ?? 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Ticket Filter & Refresh Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTicketFilter('all')}
            className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors cursor-pointer ${
              ticketFilter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Tickets
          </button>
          <button
            type="button"
            onClick={() => setTicketFilter('open')}
            className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors cursor-pointer ${
              ticketFilter === 'open'
                ? 'bg-amber-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Open / In Progress
          </button>
          <button
            type="button"
            onClick={() => setTicketFilter('resolved')}
            className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors cursor-pointer ${
              ticketFilter === 'resolved'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Resolved
          </button>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={ticketsLoading}
          className="text-xs flex items-center gap-1.5 self-end sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${ticketsLoading ? 'animate-spin' : ''}`} />
          Refresh Status
        </Button>
      </div>

      {/* Ticket List */}
      {ticketsLoading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 text-slate-400 flex flex-col items-center gap-3">
          <RefreshCw className="w-6 h-6 animate-spin text-indigo-600" />
          <p className="text-xs">Loading support tickets & SLA deadlines...</p>
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 space-y-3">
          <LifeBuoy className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="text-sm font-semibold text-slate-700">No Support Tickets Found</div>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {ticketFilter === 'all'
              ? 'You have not submitted any customer support tickets yet. Need help? Use the ticket form.'
              : `No tickets matching filter "${ticketFilter}".`}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={onSwitchToTicket}
            className="text-xs text-indigo-600 border-indigo-200 cursor-pointer"
          >
            Create First Ticket
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTickets.map((ticket) => {
            const isExpanded = expandedTicketId === ticket.id
            return (
              <Card
                key={ticket.id}
                className="border-slate-200 shadow-xs hover:border-slate-300 transition-all overflow-hidden"
              >
                <div
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer select-none bg-white hover:bg-slate-50/50"
                  onClick={() => setExpandedTicketId(isExpanded ? null : ticket.id)}
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                        {ticket.ticket_number}
                      </span>

                      {/* Status Badge */}
                      <Badge
                        className={`text-[11px] capitalize ${
                          ticket.status === 'resolved'
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : ticket.status === 'in_progress'
                            ? 'bg-blue-100 text-blue-800 border-blue-200'
                            : 'bg-amber-100 text-amber-800 border-amber-200'
                        }`}
                      >
                        {ticket.status}
                      </Badge>

                      {/* Priority Badge */}
                      <Badge
                        variant="outline"
                        className={`text-[11px] uppercase font-mono ${
                          ticket.priority === 'critical' || ticket.priority === 'high'
                            ? 'text-rose-700 border-rose-200 bg-rose-50/50'
                            : 'text-slate-600 border-slate-200'
                        }`}
                      >
                        {ticket.priority}
                      </Badge>

                      {/* Attachment Indicator */}
                      {ticket.attachment_filename && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                          <Paperclip className="w-3 h-3 text-slate-400" />
                          Attachment
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-semibold text-slate-900">
                      {ticket.subject}
                    </h3>

                    <div className="text-[11px] text-slate-400 flex items-center gap-3">
                      <span>Created: {new Date(ticket.created_at).toLocaleString()}</span>
                      <span>•</span>
                      <span className="capitalize">Category: {ticket.category.replace('_', ' ')}</span>
                    </div>
                  </div>

                  {/* SLA Countdown & Actions */}
                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <div className="text-right">
                      <div className="text-[10px] uppercase font-semibold text-slate-400">
                        Guaranteed SLA
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-xs font-bold">
                        {ticket.status === 'resolved' ? (
                          <span className="text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Resolved
                          </span>
                        ) : (
                          <span
                            className={`flex items-center gap-1 ${
                              ticket.sla_status === 'breached'
                                ? 'text-rose-600'
                                : ticket.sla_status === 'approaching_sla'
                                ? 'text-amber-600'
                                : 'text-indigo-600'
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5" />
                            {ticket.time_remaining_hours != null
                              ? `${ticket.time_remaining_hours}h left (${ticket.expected_sla_hours}h SLA)`
                              : `Within ${ticket.expected_sla_hours}h`}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-slate-400">
                      {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                    </div>
                  </div>
                </div>

                {/* Expandable Details Accordion */}
                {isExpanded && (
                  <div className="p-4 sm:p-5 bg-slate-50/80 border-t border-slate-200 space-y-4 text-xs">
                    {/* User Message */}
                    <div>
                      <div className="font-semibold text-slate-700 mb-1">Inquiry Description:</div>
                      <p className="text-slate-800 whitespace-pre-wrap bg-white p-3 rounded-lg border border-slate-200 leading-relaxed">
                        {ticket.message}
                      </p>
                    </div>

                    {/* Attachment Link */}
                    {ticket.attachment_filename && (
                      <div>
                        <div className="font-semibold text-slate-700 mb-1">Attached Document:</div>
                        <a
                          href={getTicketAttachmentUrl(ticket.ticket_number)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 px-3 py-1.5 bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 rounded-lg text-indigo-700 font-medium transition-colors"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>{ticket.attachment_filename}</span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </a>
                      </div>
                    )}

                    {/* Preliminary AI Response */}
                    {ticket.ai_response && (
                      <div>
                        <div className="font-semibold text-indigo-950 mb-1 flex items-center gap-1.5">
                          <Bot className="w-3.5 h-3.5 text-indigo-600" />
                          Automated AI Specialist Assessment:
                        </div>
                        <div className="text-slate-700 bg-indigo-50/50 p-3 rounded-lg border border-indigo-100 leading-relaxed">
                          <CleanTextDisplay text={ticket.ai_response} />
                        </div>
                      </div>
                    )}

                    {/* Engineering / Human Notes */}
                    {ticket.human_notes ? (
                      <div>
                        <div className="font-semibold text-slate-900 mb-1 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-600" />
                          Finance Engineer Resolution Notes:
                        </div>
                        <div className="text-slate-800 bg-white p-3 rounded-lg border border-slate-200 leading-relaxed">
                          <CleanTextDisplay text={ticket.human_notes} />
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-100 text-amber-900 flex items-center gap-2 text-[11px]">
                        <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>
                          Our finance engineering team is actively reviewing your ticket. Expected resolution within <strong>{ticket.expected_sla_hours} hours</strong> of submission (by {new Date(ticket.sla_deadline).toLocaleString()}).
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
