import React, { useRef, useEffect } from 'react'
import {
  Bot,
  User,
  Send,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  Clock,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CleanTextDisplay } from './cleanSupportText'

export interface ChatMessage {
  id: string
  sender: 'user' | 'agent'
  text: string
  inScope?: boolean
  timestamp: string
  suggestedFollowups?: string[]
  referenceDocs?: string[]
}

interface SupportChatTabProps {
  chatMessages: ChatMessage[]
  chatInput: string
  onChatInputChange: (val: string) => void
  onSendChat: (queryText?: string) => Promise<void>
  chatLoading: boolean
  onSwitchToTicket: () => void
}

export const SupportChatTab: React.FC<SupportChatTabProps> = ({
  chatMessages,
  chatInput,
  onChatInputChange,
  onSendChat,
  chatLoading,
  onSwitchToTicket,
}) => {
  const chatMessagesContainerRef = useRef<HTMLDivElement>(null)
  const isFirstRender = useRef(true)

  useEffect(() => {
    if (!chatMessagesContainerRef.current) return

    if (isFirstRender.current) {
      isFirstRender.current = false
      // Keep scroll constrained strictly inside the inner chat container, never moving the window
      chatMessagesContainerRef.current.scrollTop = chatMessagesContainerRef.current.scrollHeight
      return
    }

    // Smooth scroll the internal message container only
    chatMessagesContainerRef.current.scrollTo({
      top: chatMessagesContainerRef.current.scrollHeight,
      behavior: 'smooth',
    })
  }, [chatMessages])

  return (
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
        <div
          ref={chatMessagesContainerRef}
          className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/40"
        >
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

              <div className="max-w-[85%] sm:max-w-[75%] space-y-2">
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
                          onClick={() => onSendChat(sug)}
                          className="text-[11px] bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 px-2.5 py-1 rounded-md transition-colors text-left cursor-pointer"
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
        </div>

        {/* Chat Input */}
        <div className="p-3 bg-white border-t border-slate-200">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              onSendChat()
            }}
            className="flex items-center gap-2"
          >
            <Input
              value={chatInput}
              onChange={(e) => onChatInputChange(e.target.value)}
              placeholder="Ask any question about SynaptiFi reconciliation, fees, billing, or tickets..."
              className="text-xs sm:text-sm bg-slate-50 border-slate-200 focus:bg-white"
              disabled={chatLoading}
            />
            <Button
              type="submit"
              disabled={!chatInput.trim() || chatLoading}
              className="bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 px-4 cursor-pointer"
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
              onClick={() => onSendChat("What is the capital of France?")}
              className="w-full text-left p-2 rounded bg-rose-100/70 hover:bg-rose-200/70 text-rose-900 text-[11px] font-mono transition-colors cursor-pointer"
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
            onClick={onSwitchToTicket}
            className="w-full border-indigo-200 text-indigo-700 hover:bg-indigo-100/60 text-xs font-semibold cursor-pointer"
          >
            Open Ticket Form
          </Button>
        </div>
      </div>
    </div>
  )
}
