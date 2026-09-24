import React, { useEffect, useState, useRef } from 'react'
import {
  LifeBuoy,
  Send,
  Paperclip,
  Clock,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  FileText,
  UploadCloud,
  X,
  Bot,
  User,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import {
  fetchSupportTickets,
  createSupportTicket,
  sendSupportChat,
  getTicketAttachmentUrl,
} from '../services/api'
import type {
  SupportTicketItem,
  SupportTicketListResponse,
  SupportChatResponse,
} from '../types'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'

interface ChatMessage {
  id: string
  sender: 'user' | 'agent'
  text: string
  inScope?: boolean
  timestamp: string
  suggestedFollowups?: string[]
  referenceDocs?: string[]
}

// Clean markdown artifacts (##, ###, **) so raw symbols never display in support chat/cards
export function cleanSupportText(text: string): string {
  if (!text) return ''
  return text
    // 1. Convert **bold text** to clean plain text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    // 2. Remove any remaining stray asterisks ** or *
    .replace(/\*\*/g, '')
    // 3. Remove markdown headers ##, ### at line start or anywhere
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/#{2,6}\s*/g, '')
    // 4. Remove divider lines
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    .trim()
}

export function CleanTextDisplay({ text }: { text: string }) {
  const cleaned = cleanSupportText(text)
  const lines = cleaned.split('\n')

  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim()
        if (!trimmed) {
          return <div key={idx} className="h-1.5" />
        }
        if (trimmed.startsWith('•') || trimmed.startsWith('-')) {
          const content = trimmed.replace(/^[•\-]\s*/, '')
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-indigo-500 font-bold shrink-0 mt-0.5">•</span>
              <span>{content}</span>
            </div>
          )
        }
        return <p key={idx}>{trimmed}</p>
      })}
    </div>
  )
}

export default function SupportPage() {
  const [activeTab, setActiveTab] = useState<'chat' | 'ticket' | 'history'>('chat')

  // Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      sender: 'agent',
      text: "Hello! I am your dedicated SynaptiFi AI Support Specialist.\n\nI can help you with questions regarding the SynaptiFi platform, our 5-layer fee reconciliation engine, duplicate review, bank ledgers, and subscription billing.\n\nPlease note: I am strictly guardrailed to answer queries solely within the SynaptiFi application domain.",
      inScope: true,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggestedFollowups: [
        'How does the 5-layer fee protocol work?',
        'What is the difference between Starter and Pro?',
        'When will my support ticket be answered?',
        'What is the capital of France? (Test Scope Rejection)',
      ],
    },
  ])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const chatBottomRef = useRef<HTMLDivElement>(null)

  // Ticket Form State
  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState('reconciliation')
  const [priority, setPriority] = useState<'high' | 'medium' | 'critical' | 'low'>('medium')
  const [message, setMessage] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [submittingTicket, setSubmittingTicket] = useState(false)
  const [lastSubmittedTicket, setLastSubmittedTicket] = useState<SupportTicketItem | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Ticket History State
  const [ticketsData, setTicketsData] = useState<SupportTicketListResponse | null>(null)
  const [ticketsLoading, setTicketsLoading] = useState(false)
  const [expandedTicketId, setExpandedTicketId] = useState<number | null>(null)
  const [ticketFilter, setTicketFilter] = useState<'all' | 'open' | 'resolved'>('all')

  const loadTickets = async () => {
    setTicketsLoading(true)
    try {
      const data = await fetchSupportTickets()
      setTicketsData(data)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load tickets'
      toast.error('Support Tickets', { description: msg })
    } finally {
      setTicketsLoading(false)
    }
  }

  useEffect(() => {
    loadTickets()
  }, [])

  useEffect(() => {
    if (activeTab === 'chat') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [chatMessages, activeTab])

  // Handle Chat Submission
  const handleSendChat = async (queryText?: string) => {
    const textToSend = (queryText || chatInput).trim()
    if (!textToSend || chatLoading) return

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }

    setChatMessages((prev) => [...prev, userMsg])
    if (!queryText) setChatInput('')
    setChatLoading(true)

    try {
      const res: SupportChatResponse = await sendSupportChat(textToSend)
      const agentMsg: ChatMessage = {
        id: `agent-${Date.now()}`,
        sender: 'agent',
        text: cleanSupportText(res.answer),
        inScope: res.in_scope,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestedFollowups: res.suggested_followups,
        referenceDocs: res.reference_docs,
      }
      setChatMessages((prev) => [...prev, agentMsg])
    } catch (err: unknown) {
      const errText = err instanceof Error ? err.message : 'Error processing request'
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        sender: 'agent',
        text: `Sorry, an error occurred while connecting to the support specialist: ${errText}`,
        inScope: false,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }
      setChatMessages((prev) => [...prev, errorMsg])
    } finally {
      setChatLoading(false)
    }
  }

  // Handle File Selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      if (file.size > 10 * 1024 * 1024) {
        toast.error('File Too Large', { description: 'Attachments must be under 10 MB.' })
        return
      }
      setSelectedFile(file)
    }
  }

  // Handle Ticket Submission
  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!subject.trim()) {
      toast.error('Missing Subject', { description: 'Please provide a brief subject for your ticket.' })
      return
    }
    if (!message.trim() || message.trim().length < 10) {
      toast.error('Incomplete Description', { description: 'Please describe your inquiry in at least 10 characters.' })
      return
    }

    setSubmittingTicket(true)
    try {
      const formData = new FormData()
      formData.append('subject', subject.trim())
      formData.append('category', category)
      formData.append('priority', priority)
      formData.append('message', message.trim())
      if (selectedFile) {
        formData.append('file', selectedFile)
      }

      const created = await createSupportTicket(formData)
      setLastSubmittedTicket(created)
      toast.success('Ticket Submitted Successfully', {
        description: `Ticket ${created.ticket_number} logged with expected answer within ${created.expected_sla_hours} hours.`,
      })

      // Reset form
      setSubject('')
      setMessage('')
      setSelectedFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''

      // Reload ticket list
      loadTickets()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to submit ticket'
      toast.error('Submission Failed', { description: msg })
    } finally {
      setSubmittingTicket(false)
    }
  }

  // Filtered tickets
  const filteredTickets = (ticketsData?.items || []).filter((t) => {
    if (ticketFilter === 'open') return t.status === 'open' || t.status === 'in_progress'
    if (ticketFilter === 'resolved') return t.status === 'resolved' || t.status === 'closed'
    return true
  })

  return (
    <div className="workspace-page support-page space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 text-white rounded-2xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              <Clock className="w-3.5 h-3.5 text-indigo-400" />
              Guaranteed Response: 24 to 48 Hours SLA
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-3">
              <LifeBuoy className="w-8 h-8 text-indigo-400" />
              Customer Support & AI Helpdesk
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              Immediate assistance from our strictly scoped AI Support Specialist, or submit a formal engineering ticket with attachments for priority resolution within 24 to 48 hours.
            </p>
          </div>

          {/* SLA Quick Status Indicator */}
          <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 border border-white/15 flex flex-col gap-2 min-w-[220px]">
            <div className="text-xs font-semibold text-slate-300 flex items-center justify-between">
              <span>SLA Response Window</span>
              <span className="text-emerald-400 font-mono text-[11px]">ACTIVE</span>
            </div>
            <div className="text-lg font-bold text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-400" />
              24h / 48h Turnaround
            </div>
            <p className="text-[11px] text-slate-300 leading-snug">
              High/Critical issues: &lt;24h<br />
              Normal inquiries: &lt;48h
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex overflow-x-auto border-b border-border bg-card rounded-xl p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`min-w-max flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-medium text-xs sm:text-sm transition-all ${
            activeTab === 'chat'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Bot className="w-4 h-4" />
          AI Support Specialist
          <span className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/30 text-white font-mono">
            Strict Scope
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ticket')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-medium text-xs sm:text-sm transition-all ${
            activeTab === 'ticket'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Paperclip className="w-4 h-4" />
          Submit Ticket
          <span className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-700 font-semibold font-mono">
            24-48h SLA
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-medium text-xs sm:text-sm transition-all ${
            activeTab === 'history'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Clock className="w-4 h-4" />
          Ticket Tracker
          {ticketsData && ticketsData.total_count > 0 && (
            <span className="ml-1 px-1.5 py-0.5 text-[11px] rounded-full bg-slate-200 text-slate-700">
              {ticketsData.total_count}
            </span>
          )}
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: AI SUPPORT SPECIALIST (STRICT GUARDRAILS) */}
      {/* ========================================================================= */}
      {activeTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Main Chat Stream */}
          <div className="lg:col-span-3 flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden h-[640px]">
            {/* Chat Header with Strict Guardrail Notification */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    SynaptiFi Support Specialist
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  </div>
                  <p className="text-xs text-slate-500">Autonomous Finance Domain Assistant</p>
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 border border-amber-200 rounded-full text-[11px] text-amber-800 font-medium">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                <span>Strict Guardrail: SynaptiFi scope only</span>
              </div>
            </div>

            {/* Guardrail Callout Banner */}
            <div className="px-4 py-2 bg-indigo-50/70 border-b border-indigo-100 text-[11px] text-indigo-900 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>
                  <strong>Application Scope Guardrail Active:</strong> This agent is authorized to answer queries strictly regarding the SynaptiFi application, 5-layer fee protocol, OCR extraction, bank matching, and billing. Questions outside this scope are strictly declined.
                </span>
              </div>
            </div>

            {/* Message Thread */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/40">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.sender === 'agent' && (
                    <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5 border border-indigo-200">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}

                  <div className={`max-w-[85%] sm:max-w-[75%] space-y-2`}>
                    <div
                      className={`p-4 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-2xs ${
                        msg.sender === 'user'
                          ? 'bg-indigo-600 text-white rounded-tr-xs'
                          : msg.inScope === false
                          ? 'bg-rose-50 border border-rose-200 text-rose-950 rounded-tl-xs'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-tl-xs'
                      }`}
                    >
                      {/* Guardrail badge */}
                      {msg.sender === 'agent' && (
                        <div className="mb-2 flex items-center gap-1.5 text-[11px]">
                          {msg.inScope === false ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded">
                              <ShieldAlert className="w-3 h-3 text-rose-600" />
                              Out of Scope • Guardrail Rejection
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              <ShieldCheck className="w-3 h-3 text-emerald-600" />
                              In-Scope • SynaptiFi Knowledge Verified
                            </span>
                          )}
                        </div>
                      )}

                      <CleanTextDisplay text={msg.text} />

                      {/* Suggested Followups */}
                      {msg.suggestedFollowups && msg.suggestedFollowups.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-1.5">
                          <span className="text-[11px] font-semibold text-slate-500 w-full mb-1">
                            Suggested Queries:
                          </span>
                          {msg.suggestedFollowups.map((sug, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => handleSendChat(sug)}
                              className="text-[11px] bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 px-2.5 py-1 rounded-md transition-colors text-left"
                            >
                              {sug}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div
                      className={`text-[10px] text-slate-400 px-1 ${
                        msg.sender === 'user' ? 'text-right' : 'text-left'
                      }`}
                    >
                      {msg.timestamp}
                    </div>
                  </div>

                  {msg.sender === 'user' && (
                    <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>
              ))}

              {chatLoading && (
                <div className="flex gap-3 justify-start items-center">
                  <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 border border-indigo-200">
                    <Bot className="w-4 h-4 animate-spin" />
                  </div>
                  <div className="bg-white border border-slate-200 text-slate-500 p-3 rounded-2xl text-xs flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-500 animate-pulse" />
                    Checking query against SynaptiFi application domain...
                  </div>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Chat Input */}
            <div className="p-3 bg-white border-t border-slate-200">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  handleSendChat()
                }}
                className="flex items-center gap-2"
              >
                <Input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask any question about SynaptiFi reconciliation, fees, billing, or tickets..."
                  className="text-xs sm:text-sm bg-slate-50 border-slate-200 focus:bg-white"
                  disabled={chatLoading}
                />
                <Button
                  type="submit"
                  disabled={!chatInput.trim() || chatLoading}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 px-4"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            </div>
          </div>

          {/* Quick Help & Scope Rules Sidebar */}
          <div className="space-y-4">
            <Card className="border-slate-200 shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2 text-slate-900">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Allowed In-Scope Topics
                </CardTitle>
                <CardDescription className="text-xs">
                  Instant AI answers are available for:
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-slate-600">
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>5-Layer Fee Protocol:</strong> Exact matches, 1-3.5% fee tolerance, date window</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Duplicate Review:</strong> Fuzzy match scoring, false positive quarantine</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Split Reconciliation:</strong> Lumped bank credits, staggered installments</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Subscription Plans:</strong> Starter, Pro, Enterprise limits, Razorpay billing</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Guaranteed SLA:</strong> 24 to 48 hours response time policies</span>
                </div>
              </CardContent>
            </Card>

            <Card className="border-rose-100 bg-rose-50/40 shadow-xs">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold flex items-center gap-2 text-rose-800">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  Strict Scope Refusal Policy
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-rose-900/80 space-y-2">
                <p>
                  Inquiries regarding general trivia, movies, sports, recipes, or general programming unrelated to SynaptiFi are strictly declined.
                </p>
                <button
                  type="button"
                  onClick={() => handleSendChat("What is the capital of France?")}
                  className="w-full text-left p-2 rounded bg-rose-100/70 hover:bg-rose-200/70 text-rose-900 text-[11px] font-mono transition-colors"
                >
                  ⚡ Test: "What is the capital of France?"
                </button>
              </CardContent>
            </Card>

            {/* Need Human Engineer banner */}
            <div className="p-4 rounded-xl bg-gradient-to-br from-indigo-50 to-slate-100 border border-indigo-100 text-xs space-y-2">
              <div className="font-semibold text-indigo-950 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-indigo-600" />
                Need Human Engineer Review?
              </div>
              <p className="text-slate-600 leading-relaxed">
                If you have a complex discrepancy or need invoice data investigated, submit a formal ticket with your files attached. Guaranteed response in <strong>24 to 48 hours</strong>.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveTab('ticket')}
                className="w-full border-indigo-200 text-indigo-700 hover:bg-indigo-100/60 text-xs font-semibold"
              >
                Open Ticket Form
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: SUBMIT TICKET WITH ATTACHMENT & 24-48H SLA */}
      {/* ========================================================================= */}
      {activeTab === 'ticket' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Form */}
          <div className="lg:col-span-2">
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <FileText className="w-5 h-5 text-indigo-600" />
                      Create Support Ticket
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Attach documents (PDF, CSV, screenshots) and receive a guaranteed answer within 24 to 48 hours.
                    </CardDescription>
                  </div>
                  <Badge className="bg-indigo-100 text-indigo-800 border-indigo-200 font-mono text-xs">
                    SLA: 24h - 48h
                  </Badge>
                </div>
              </CardHeader>

              <CardContent>
                <form onSubmit={handleSubmitTicket} className="space-y-4">
                  {/* Subject */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Subject / Summary <span className="text-rose-500">*</span>
                    </label>
                    <Input
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="e.g. Bank credit of $4,850 not auto-matching invoice #INV-8912"
                      required
                      className="text-xs sm:text-sm bg-slate-50 focus:bg-white"
                    />
                  </div>

                  {/* Category & Priority Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Category
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="reconciliation">AI Reconciliation & 5-Layer Fee</option>
                        <option value="ocr_extraction">Invoice OCR Extraction / PDF Parsing</option>
                        <option value="ledger_matching">Bank Ledger & CSV Statements</option>
                        <option value="duplicate_review">Duplicate Invoice Review</option>
                        <option value="billing_subscription">Billing, Razorpay & Plan Limits</option>
                        <option value="general">General Support / Account</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                        <span>Priority (Determines SLA)</span>
                        <span className="text-indigo-600 font-mono text-[11px]">
                          {priority === 'critical' || priority === 'high' ? '24 Hours SLA' : '48 Hours SLA'}
                        </span>
                      </label>
                      <select
                        value={priority}
                        onChange={(e) => setPriority(e.target.value as any)}
                        className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="medium">Medium Priority (Expected resolution: 48 Hours)</option>
                        <option value="high">High Priority (Expected resolution: 24 Hours)</option>
                        <option value="critical">Critical / Blocking (Expected resolution: 24 Hours)</option>
                        <option value="low">Low Priority (Expected resolution: 48 Hours)</option>
                      </select>
                    </div>
                  </div>

                  {/* Message */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Detailed Message <span className="text-rose-500">*</span>
                    </label>
                    <Textarea
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Please include relevant invoice IDs, transaction reference numbers, amounts, dates, or error messages..."
                      rows={5}
                      required
                      className="text-xs sm:text-sm bg-slate-50 focus:bg-white"
                    />
                  </div>

                  {/* File Attachment Drag & Drop */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      File Attachment (Optional)
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      onChange={handleFileChange}
                      accept=".pdf,.csv,.tsv,.txt,.png,.jpg,.jpeg,.xlsx,.docx,.zip,.log"
                      className="hidden"
                    />

                    {!selectedFile ? (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="border-2 border-dashed border-slate-200 hover:border-indigo-400 bg-slate-50/50 hover:bg-indigo-50/20 rounded-xl p-6 text-center cursor-pointer transition-colors"
                      >
                        <UploadCloud className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <div className="text-xs font-semibold text-slate-700">
                          Click or drag and drop to attach file
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Invoice PDF, Bank Statement CSV, error screenshot, or logs (Max 10 MB)
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between p-3 bg-indigo-50/60 border border-indigo-200 rounded-xl">
                        <div className="flex items-center gap-2.5 overflow-hidden">
                          <FileText className="w-5 h-5 text-indigo-600 shrink-0" />
                          <div className="truncate">
                            <div className="text-xs font-medium text-slate-800 truncate">
                              {selectedFile.name}
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              {(selectedFile.size / 1024).toFixed(1)} KB
                            </div>
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedFile(null)
                            if (fileInputRef.current) fileInputRef.current.value = ''
                          }}
                          className="text-slate-400 hover:text-rose-600 h-8 w-8 p-0"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Guaranteed SLA Callout */}
                  <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3">
                    <Clock className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="text-xs text-emerald-950 space-y-1">
                      <div className="font-semibold flex items-center gap-1.5">
                        Guaranteed Answer in {priority === 'critical' || priority === 'high' ? '24' : '48'} Hours
                        <span className="text-[10px] bg-emerald-200 text-emerald-800 px-1.5 py-0.2 rounded font-mono">
                          SLA Bound
                        </span>
                      </div>
                      <p className="text-emerald-800/90 leading-relaxed text-[11px]">
                        Your ticket will be assigned directly to our finance engineering team. An automated preliminary AI assessment is also generated immediately upon submission.
                      </p>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <Button
                    type="submit"
                    disabled={submittingTicket}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 text-xs sm:text-sm"
                  >
                    {submittingTicket ? (
                      <span className="flex items-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Logging Ticket & Computing SLA Deadline...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Send className="w-4 h-4" />
                        Submit Support Ticket (Guaranteed {priority === 'critical' || priority === 'high' ? '24h' : '48h'} SLA)
                      </span>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* SLA Policies & Confirmation Card */}
          <div className="space-y-4">
            {lastSubmittedTicket && (
              <Card className="border-emerald-200 bg-emerald-50/50 shadow-xs">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    Ticket Successfully Created
                  </div>
                  <CardDescription className="text-xs text-emerald-700">
                    Your SLA deadline is actively running.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  <div className="p-2.5 bg-white rounded-lg border border-emerald-200 space-y-1">
                    <div className="text-[11px] text-slate-500">Ticket Number</div>
                    <div className="font-mono font-bold text-slate-900 text-sm">
                      {lastSubmittedTicket.ticket_number}
                    </div>
                  </div>

                  <div className="p-2.5 bg-white rounded-lg border border-emerald-200 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] text-slate-500">Expected SLA</div>
                      <div className="font-bold text-slate-900">
                        Within {lastSubmittedTicket.expected_sla_hours} Hours
                      </div>
                    </div>
                    <Badge className="bg-emerald-100 text-emerald-800 font-mono">
                      ~{lastSubmittedTicket.time_remaining_hours}h left
                    </Badge>
                  </div>

                  {lastSubmittedTicket.ai_response && (
                    <div className="p-3 bg-white rounded-lg border border-emerald-200 space-y-1.5">
                      <div className="font-semibold text-slate-800 flex items-center gap-1.5 text-[11px]">
                        <Bot className="w-3.5 h-3.5 text-indigo-600" />
                        Preliminary AI Assessment:
                      </div>
                      <div className="text-slate-600 text-[11px] leading-relaxed">
                        <CleanTextDisplay text={lastSubmittedTicket.ai_response} />
                      </div>
                    </div>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTab('history')}
                    className="w-full border-emerald-300 text-emerald-800 hover:bg-emerald-100/60 text-xs font-semibold"
                  >
                    View in Ticket Tracker
                  </Button>
                </CardContent>
              </Card>
            )}

            <Card className="border-slate-200 shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2 text-slate-900">
                  <Clock className="w-4 h-4 text-indigo-600" />
                  SLA Response Commitment
                </CardTitle>
                <CardDescription className="text-xs">
                  How our engineering response SLA works:
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-slate-600">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                  <div className="font-semibold text-slate-900 flex items-center justify-between">
                    <span>Critical & High Priority</span>
                    <Badge variant="outline" className="text-rose-700 border-rose-200 bg-rose-50 font-mono">
                      &lt; 24 Hours
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Payment reconciliation failures, ingestion blockage, or audit discrepancies.
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                  <div className="font-semibold text-slate-900 flex items-center justify-between">
                    <span>Medium & Low Priority</span>
                    <Badge variant="outline" className="text-amber-700 border-amber-200 bg-amber-50 font-mono">
                      &lt; 48 Hours
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    General questions, custom fee protocol adjustments, or feature inquiries.
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-indigo-50/50 border border-indigo-100 space-y-1">
                  <div className="font-semibold text-indigo-950 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                    Audit Trail Guarantee
                  </div>
                  <p className="text-[11px] text-indigo-900/80">
                    Every ticket is cryptographically stamped with its submission timestamp and SLA deadline.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: TICKET TRACKER WITH ACTIVE SLA COUNTDOWN */}
      {/* ========================================================================= */}
      {activeTab === 'history' && (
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
                className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors ${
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
                className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors ${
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
                className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors ${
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
              onClick={loadTickets}
              disabled={ticketsLoading}
              className="text-xs flex items-center gap-1.5 self-end sm:self-auto"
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
                onClick={() => setActiveTab('ticket')}
                className="text-xs text-indigo-600 border-indigo-200"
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
      )}
    </div>
  )
}
