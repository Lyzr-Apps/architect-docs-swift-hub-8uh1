'use client'

import { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { useLyzrAgentEvents } from '@/lib/lyzrAgentEvents'
import { AgentActivityPanel } from '@/components/AgentActivityPanel'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { VscFiles, VscSymbolFile, VscHistory, VscSettingsGear, VscFileCode, VscGitMerge, VscMail, VscCalendar } from 'react-icons/vsc'
import { Loader2, X, Plus, ChevronDown, ChevronUp, CheckCircle2, XCircle, FileText, Layers, Cloud, Box, Hexagon, Server, AlertCircle } from 'lucide-react'

// --- Agent IDs ---
const AGENT_DOC_MANAGER = '6996ecec0ec35fe64b433816'
const AGENT_GITHUB = '6996ed1a48f72e2d6a13ffa3'
const AGENT_REVIEW = '6996ed1b48f72e2d6a13ffa5'

// --- Interfaces ---
interface DocSection {
  section_number: string
  section_title: string
  content: string
}

interface DocMetadata {
  version: string
  generated_date: string
  template_type: string
  total_sections: number
}

interface GeneratedDocument {
  document_title: string
  template_used: string
  sections: DocSection[]
  metadata: DocMetadata
  analysis_summary: string
}

interface HistoryEntry {
  id: string
  title: string
  template: string
  date: string
  status: string
  document: GeneratedDocument
}

interface StatusMessage {
  type: 'idle' | 'success' | 'error'
  message: string
}

// --- Templates data ---
const TEMPLATES = [
  { id: 'microservices', name: 'Microservices', description: 'Distributed architecture with independently deployable services communicating via APIs. Best for large, scalable systems.', sections: 12, icon: Layers },
  { id: 'monolith', name: 'Monolith', description: 'Single deployable unit containing all application logic. Ideal for smaller projects or initial MVPs.', sections: 8, icon: Box },
  { id: 'event-driven', name: 'Event-Driven', description: 'Asynchronous architecture using event producers and consumers. Perfect for real-time data processing.', sections: 10, icon: AlertCircle },
  { id: 'serverless', name: 'Serverless', description: 'Cloud-native architecture using managed functions and services. Minimal ops overhead.', sections: 9, icon: Cloud },
  { id: 'layered', name: 'Layered', description: 'Traditional N-tier architecture with presentation, business, and data layers. Well-understood patterns.', sections: 8, icon: Server },
  { id: 'hexagonal', name: 'Hexagonal', description: 'Ports and adapters pattern isolating core domain from external concerns. Highly testable.', sections: 10, icon: Hexagon },
]

// --- Sample data ---
const SAMPLE_REQUIREMENTS = `E-Commerce Platform Requirements:

1. User Management: Registration, authentication (OAuth2 + JWT), role-based access control (admin, seller, buyer)
2. Product Catalog: CRUD operations, search with Elasticsearch, categories, filtering, image uploads to S3
3. Shopping Cart: Real-time cart management, session persistence, price calculation
4. Order Processing: Order creation, payment integration (Stripe), order status tracking, email notifications
5. Inventory Management: Stock tracking, low-stock alerts, supplier management
6. Analytics Dashboard: Sales metrics, user behavior tracking, revenue reports

Non-functional Requirements:
- 99.9% uptime SLA
- API response time < 200ms (p95)
- Support 10,000 concurrent users
- GDPR compliance for EU users
- Horizontal scaling capability

Tech Stack: Node.js/TypeScript backend, React frontend, PostgreSQL + Redis, Docker/Kubernetes, AWS deployment`

const SAMPLE_DOCUMENT: GeneratedDocument = {
  document_title: 'E-Commerce Platform System Design Document',
  template_used: 'Microservices Architecture Template',
  sections: [
    { section_number: '1.0', section_title: 'Executive Summary', content: 'This document outlines the system design for a scalable e-commerce platform built on a microservices architecture. The platform supports user management, product catalog, shopping cart, order processing, inventory management, and analytics capabilities. The design prioritizes horizontal scalability, fault tolerance, and maintainability.' },
    { section_number: '2.0', section_title: 'System Architecture Overview', content: 'The system follows a **microservices architecture pattern** with the following core services:\n\n- **API Gateway**: Central entry point handling routing, rate limiting, and authentication\n- **User Service**: Manages registration, authentication (OAuth2 + JWT), and RBAC\n- **Product Service**: Handles catalog CRUD, search integration with Elasticsearch\n- **Cart Service**: Real-time cart management with Redis-backed sessions\n- **Order Service**: Order lifecycle management with Stripe payment integration\n- **Inventory Service**: Stock tracking and supplier management\n- **Analytics Service**: Event-driven metrics collection and reporting\n\nInter-service communication uses a combination of synchronous REST/gRPC calls and asynchronous messaging via Apache Kafka.' },
    { section_number: '3.0', section_title: 'Data Architecture', content: '### Database Strategy\n\nEach microservice owns its data store following the database-per-service pattern:\n\n- **User Service**: PostgreSQL (relational user data, roles, permissions)\n- **Product Service**: PostgreSQL + Elasticsearch (catalog data + full-text search)\n- **Cart Service**: Redis (session-based ephemeral data)\n- **Order Service**: PostgreSQL (transactional order data)\n- **Inventory Service**: PostgreSQL (stock levels, supplier data)\n- **Analytics Service**: ClickHouse (columnar storage for analytics queries)\n\n### Data Consistency\n\nEvent sourcing with Kafka ensures eventual consistency across services. Critical flows (order + payment) use the Saga pattern for distributed transactions.' },
    { section_number: '4.0', section_title: 'API Contracts', content: '### REST API Standards\n\nAll APIs follow OpenAPI 3.0 specification with:\n- Versioned endpoints: `/api/v1/resource`\n- Standard HTTP status codes\n- Pagination via cursor-based pagination\n- Rate limiting: 1000 req/min per user\n\n### Key Endpoints\n\n- `POST /api/v1/auth/login` - User authentication\n- `GET /api/v1/products?q=search` - Product search\n- `POST /api/v1/cart/items` - Add to cart\n- `POST /api/v1/orders` - Create order\n- `GET /api/v1/analytics/dashboard` - Dashboard metrics' },
    { section_number: '5.0', section_title: 'Non-Functional Requirements', content: '### Performance\n- API response time < 200ms (p95)\n- Support 10,000 concurrent users\n- Database query optimization with proper indexing\n\n### Availability\n- 99.9% uptime SLA\n- Multi-AZ deployment on AWS\n- Circuit breaker pattern for fault isolation\n\n### Security\n- GDPR compliance for EU users\n- Data encryption at rest and in transit\n- Regular security audits and penetration testing\n\n### Scalability\n- Horizontal pod autoscaling via Kubernetes HPA\n- Database read replicas for query distribution\n- CDN for static asset delivery' },
  ],
  metadata: { version: '1.0', generated_date: '2026-02-19', template_type: 'microservices', total_sections: 5 },
  analysis_summary: 'Requirements analysis identified 6 core services, 12 dependencies, 3 integration points (Stripe, Elasticsearch, S3), and 4 non-functional requirement categories. The microservices architecture template is recommended for this scale of system.',
}

// --- Agents config ---
const AGENTS = [
  { id: '6996ecec0ec35fe64b433816', name: 'Document Generation Manager', purpose: 'Coordinates analysis and drafting sub-agents', type: 'Manager' },
  { id: '6996ecdd507e70aef3ea25bb', name: 'Requirements Analyzer', purpose: 'Parses requirements into structured components', type: 'Sub-agent' },
  { id: '6996ecdd00057fe9f1918ce3', name: 'Document Drafter', purpose: 'Generates full design document from template', type: 'Sub-agent' },
  { id: '6996ed1a48f72e2d6a13ffa3', name: 'GitHub Version Agent', purpose: 'Commits documents to GitHub repositories', type: 'Independent' },
  { id: '6996ed1b48f72e2d6a13ffa5', name: 'Review Notification Agent', purpose: 'Sends review emails and schedules meetings', type: 'Independent' },
]

// --- Markdown helpers ---
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-foreground">{part}</strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1 text-primary">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1 text-primary">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2 text-primary">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm text-muted-foreground">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm text-muted-foreground">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm text-muted-foreground">{formatInline(line)}</p>
      })}
    </div>
  )
}

// --- Document Renderer ---
function DocumentRenderer({ doc }: { doc: GeneratedDocument | null }) {
  if (!doc) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-20 text-muted-foreground">
        <VscFileCode className="w-16 h-16 mb-4 opacity-30" />
        <p className="text-lg font-mono">Generate a document to see preview here</p>
        <p className="text-sm mt-2 opacity-60">Enter your requirements and click Generate Design Doc</p>
      </div>
    )
  }

  const sections = Array.isArray(doc?.sections) ? doc.sections : []

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-bold font-mono text-primary">{doc?.document_title ?? 'Untitled Document'}</h1>
        <div className="flex items-center gap-3 mt-2">
          <Badge variant="outline" className="font-mono text-xs">{doc?.template_used ?? 'Unknown Template'}</Badge>
          {doc?.metadata?.version && <Badge variant="secondary" className="font-mono text-xs">v{doc.metadata.version}</Badge>}
        </div>
      </div>

      {sections.map((section, idx) => (
        <div key={idx} className="space-y-2">
          <h2 className="text-base font-bold font-mono text-accent flex items-center gap-2">
            <span className="text-primary opacity-60">{section?.section_number ?? ''}</span>
            {section?.section_title ?? ''}
          </h2>
          <div className="pl-2 border-l-2 border-border">
            {renderMarkdown(section?.content ?? '')}
          </div>
        </div>
      ))}

      {doc?.analysis_summary && (
        <div className="mt-6 p-4 bg-secondary border border-border">
          <h3 className="text-sm font-bold font-mono text-primary mb-2">Analysis Summary</h3>
          {renderMarkdown(doc.analysis_summary)}
        </div>
      )}

      {doc?.metadata && (
        <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t border-border text-xs text-muted-foreground font-mono">
          {doc.metadata.generated_date && <span>Date: {doc.metadata.generated_date}</span>}
          {doc.metadata.template_type && <span>Template: {doc.metadata.template_type}</span>}
          {doc.metadata.total_sections != null && <span>Sections: {doc.metadata.total_sections}</span>}
        </div>
      )}
    </div>
  )
}

// --- Loading skeleton ---
function DocSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div>
        <Skeleton className="h-8 w-3/4 bg-muted" />
        <div className="flex gap-2 mt-3">
          <Skeleton className="h-5 w-32 bg-muted" />
          <Skeleton className="h-5 w-16 bg-muted" />
        </div>
      </div>
      <Separator />
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="space-y-3">
          <Skeleton className="h-5 w-1/2 bg-muted" />
          <Skeleton className="h-3 w-full bg-muted" />
          <Skeleton className="h-3 w-5/6 bg-muted" />
          <Skeleton className="h-3 w-4/6 bg-muted" />
          <Skeleton className="h-3 w-full bg-muted" />
        </div>
      ))}
    </div>
  )
}

// --- Main Page ---
export default function Page() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<'workspace' | 'review' | 'templates' | 'history' | 'settings'>('workspace')
  const [sampleDataOn, setSampleDataOn] = useState(false)

  // Workspace state
  const [requirements, setRequirements] = useState('')
  const [selectedTemplate, setSelectedTemplate] = useState('microservices')
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatedDocument, setGeneratedDocument] = useState<GeneratedDocument | null>(null)
  const [refineFeedback, setRefineFeedback] = useState('')
  const [isRefining, setIsRefining] = useState(false)
  const [generateError, setGenerateError] = useState('')

  // Review & Publish state
  const [repoName, setRepoName] = useState('')
  const [branch, setBranch] = useState('main')
  const [filePath, setFilePath] = useState('docs/system-design.md')
  const [commitMessage, setCommitMessage] = useState('')
  const [isCommitting, setIsCommitting] = useState(false)
  const [commitStatus, setCommitStatus] = useState<StatusMessage>({ type: 'idle', message: '' })

  const [reviewerEmails, setReviewerEmails] = useState<string[]>([])
  const [emailInput, setEmailInput] = useState('')
  const [meetingTitle, setMeetingTitle] = useState('')
  const [meetingDateTime, setMeetingDateTime] = useState('')
  const [reviewNotes, setReviewNotes] = useState('')
  const [isNotifying, setIsNotifying] = useState(false)
  const [notifyStatus, setNotifyStatus] = useState<StatusMessage>({ type: 'idle', message: '' })

  // Collapsible panels
  const [githubOpen, setGithubOpen] = useState(true)
  const [reviewOpen, setReviewOpen] = useState(true)

  // History
  const [documentHistory, setDocumentHistory] = useState<HistoryEntry[]>([])
  const [selectedHistoryDoc, setSelectedHistoryDoc] = useState<HistoryEntry | null>(null)

  // Active agent tracking
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)

  // Agent activity monitoring
  const agentActivity = useLyzrAgentEvents(sessionId)

  // Load history from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('archdocs_history')
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setDocumentHistory(parsed)
        }
      }
    } catch {
      // ignore
    }
  }, [])

  // Save history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('archdocs_history', JSON.stringify(documentHistory))
    } catch {
      // ignore
    }
  }, [documentHistory])

  // Sample data toggle
  useEffect(() => {
    if (sampleDataOn) {
      setRequirements(SAMPLE_REQUIREMENTS)
      setGeneratedDocument(SAMPLE_DOCUMENT)
      setRepoName('archdocs-ecommerce')
      setCommitMessage('Add system design document v1.0')
      setReviewerEmails(['alice@company.com', 'bob@company.com'])
      setMeetingTitle('Design Review: E-Commerce Platform')
      setMeetingDateTime('2026-02-25T10:00')
      setReviewNotes('Please review the e-commerce platform system design. Focus on scalability and data architecture sections.')
      setDocumentHistory((prev) => {
        if (prev.length > 0) return prev
        return [
          { id: 'sample-1', title: 'E-Commerce Platform System Design Document', template: 'microservices', date: '2026-02-19T09:00:00.000Z', status: 'generated', document: SAMPLE_DOCUMENT },
          { id: 'sample-2', title: 'Payment Gateway Design', template: 'event-driven', date: '2026-02-18T14:30:00.000Z', status: 'generated', document: { ...SAMPLE_DOCUMENT, document_title: 'Payment Gateway Design', template_used: 'Event-Driven Architecture Template', metadata: { ...SAMPLE_DOCUMENT.metadata, template_type: 'event-driven' } } },
          { id: 'sample-3', title: 'Auth Service Architecture', template: 'hexagonal', date: '2026-02-17T11:15:00.000Z', status: 'generated', document: { ...SAMPLE_DOCUMENT, document_title: 'Auth Service Architecture', template_used: 'Hexagonal Architecture Template', metadata: { ...SAMPLE_DOCUMENT.metadata, template_type: 'hexagonal' } } },
        ]
      })
    } else {
      setRequirements('')
      setGeneratedDocument(null)
      setRepoName('')
      setCommitMessage('')
      setReviewerEmails([])
      setMeetingTitle('')
      setMeetingDateTime('')
      setReviewNotes('')
      setGenerateError('')
      setCommitStatus({ type: 'idle', message: '' })
      setNotifyStatus({ type: 'idle', message: '' })
    }
  }, [sampleDataOn])

  // --- Handlers ---
  const handleGenerate = useCallback(async () => {
    if (!requirements.trim()) return
    setIsGenerating(true)
    setGeneratedDocument(null)
    setGenerateError('')
    setActiveAgentId(AGENT_DOC_MANAGER)
    agentActivity.setProcessing(true)

    const message = `Generate a system design document using the ${selectedTemplate} architecture template.\n\nRequirements:\n${requirements}`
    const result = await callAIAgent(message, AGENT_DOC_MANAGER)

    if (result.session_id) {
      setSessionId(result.session_id)
    }

    if (result.success) {
      const parsed = parseLLMJson(result.response?.result || result.response)
      const doc: GeneratedDocument = {
        document_title: parsed?.document_title ?? 'Untitled Document',
        template_used: parsed?.template_used ?? selectedTemplate,
        sections: Array.isArray(parsed?.sections) ? parsed.sections : [],
        metadata: {
          version: parsed?.metadata?.version ?? '1.0',
          generated_date: parsed?.metadata?.generated_date ?? new Date().toISOString().split('T')[0],
          template_type: parsed?.metadata?.template_type ?? selectedTemplate,
          total_sections: parsed?.metadata?.total_sections ?? (Array.isArray(parsed?.sections) ? parsed.sections.length : 0),
        },
        analysis_summary: parsed?.analysis_summary ?? '',
      }
      setGeneratedDocument(doc)

      const historyEntry: HistoryEntry = {
        id: Date.now().toString(),
        title: doc.document_title,
        template: doc.metadata.template_type,
        date: new Date().toISOString(),
        status: 'generated',
        document: doc,
      }
      setDocumentHistory((prev) => [historyEntry, ...prev])
    } else {
      setGenerateError(result.error || 'Failed to generate document. Please try again.')
    }
    setIsGenerating(false)
    setActiveAgentId(null)
    agentActivity.setProcessing(false)
  }, [requirements, selectedTemplate, agentActivity])

  const handleRefine = useCallback(async () => {
    if (!refineFeedback.trim() || !generatedDocument) return
    setIsRefining(true)
    setGenerateError('')
    setActiveAgentId(AGENT_DOC_MANAGER)
    agentActivity.setProcessing(true)

    const existingSections = Array.isArray(generatedDocument.sections)
      ? generatedDocument.sections.map((s) => `${s?.section_number ?? ''} ${s?.section_title ?? ''}: ${s?.content ?? ''}`).join('\n')
      : ''

    const message = `Refine the following design document based on this feedback:\n\nFeedback: ${refineFeedback}\n\nCurrent Document Title: ${generatedDocument.document_title}\nTemplate: ${generatedDocument.template_used}\nCurrent Sections:\n${existingSections}\n\nPlease update the relevant sections while maintaining the overall structure.`
    const result = await callAIAgent(message, AGENT_DOC_MANAGER)

    if (result.session_id) {
      setSessionId(result.session_id)
    }

    if (result.success) {
      const parsed = parseLLMJson(result.response?.result || result.response)
      const doc: GeneratedDocument = {
        document_title: parsed?.document_title ?? generatedDocument.document_title,
        template_used: parsed?.template_used ?? generatedDocument.template_used,
        sections: Array.isArray(parsed?.sections) ? parsed.sections : generatedDocument.sections,
        metadata: {
          version: parsed?.metadata?.version ?? generatedDocument.metadata.version,
          generated_date: parsed?.metadata?.generated_date ?? generatedDocument.metadata.generated_date,
          template_type: parsed?.metadata?.template_type ?? generatedDocument.metadata.template_type,
          total_sections: parsed?.metadata?.total_sections ?? (Array.isArray(parsed?.sections) ? parsed.sections.length : generatedDocument.metadata.total_sections),
        },
        analysis_summary: parsed?.analysis_summary ?? generatedDocument.analysis_summary,
      }
      setGeneratedDocument(doc)
    } else {
      setGenerateError(result.error || 'Failed to refine document.')
    }
    setIsRefining(false)
    setRefineFeedback('')
    setActiveAgentId(null)
    agentActivity.setProcessing(false)
  }, [refineFeedback, generatedDocument, agentActivity])

  const handleCommit = useCallback(async () => {
    if (!repoName || !generatedDocument) return
    setIsCommitting(true)
    setCommitStatus({ type: 'idle', message: '' })
    setActiveAgentId(AGENT_GITHUB)
    agentActivity.setProcessing(true)

    const sections = Array.isArray(generatedDocument.sections) ? generatedDocument.sections : []
    const docContent = sections
      .map((s) => `## ${s?.section_number ?? ''} ${s?.section_title ?? ''}\n\n${s?.content ?? ''}`)
      .join('\n\n')

    const message = `Commit the following design document to GitHub.\n\nRepository: ${repoName}\nBranch: ${branch}\nFile Path: ${filePath}\nCommit Message: ${commitMessage || 'Add system design document'}\n\nDocument Content:\n# ${generatedDocument.document_title || 'System Design Document'}\n\n${docContent}`

    const result = await callAIAgent(message, AGENT_GITHUB)

    if (result.session_id) {
      setSessionId(result.session_id)
    }

    if (result.success) {
      const parsed = parseLLMJson(result.response?.result || result.response)
      const repoUrl = parsed?.repository_url ?? ''
      const details = parsed?.details ?? 'Document committed successfully'
      const statusVal = parsed?.status ?? 'success'
      const commitBranch = parsed?.branch ?? branch
      const commitFilePath = parsed?.file_path ?? filePath
      const commitMsg = parsed?.commit_message ?? commitMessage
      setCommitStatus({
        type: 'success',
        message: `Status: ${statusVal} | ${details}${repoUrl ? ` | Repo: ${repoUrl}` : ''} | Branch: ${commitBranch} | Path: ${commitFilePath} | Message: ${commitMsg}`,
      })
    } else {
      setCommitStatus({ type: 'error', message: result.error || 'Failed to commit' })
    }
    setIsCommitting(false)
    setActiveAgentId(null)
    agentActivity.setProcessing(false)
  }, [repoName, branch, filePath, commitMessage, generatedDocument, agentActivity])

  const handleNotify = useCallback(async () => {
    if (reviewerEmails.length === 0 || !generatedDocument) return
    setIsNotifying(true)
    setNotifyStatus({ type: 'idle', message: '' })
    setActiveAgentId(AGENT_REVIEW)
    agentActivity.setProcessing(true)

    const message = `Send review requests and schedule a review meeting.\n\nReviewers: ${reviewerEmails.join(', ')}\nMeeting Title: ${meetingTitle || `Design Review: ${generatedDocument.document_title}`}\nMeeting Date/Time: ${meetingDateTime}\nReview Notes: ${reviewNotes || 'Please review the attached system design document.'}\n\nDocument Title: ${generatedDocument.document_title || 'System Design Document'}`

    const result = await callAIAgent(message, AGENT_REVIEW)

    if (result.session_id) {
      setSessionId(result.session_id)
    }

    if (result.success) {
      const parsed = parseLLMJson(result.response?.result || result.response)
      const emailStatus = parsed?.email_status ?? 'sent'
      const calendarStatus = parsed?.calendar_event_status ?? ''
      const eventTitle = parsed?.event_title ?? ''
      const eventDatetime = parsed?.event_datetime ?? ''
      const details = parsed?.details ?? 'Notifications sent successfully'
      const recipients = Array.isArray(parsed?.recipients) ? parsed.recipients : reviewerEmails
      setNotifyStatus({
        type: 'success',
        message: `Email: ${emailStatus} to ${recipients.length} recipient(s) (${recipients.join(', ')}). Calendar: ${calendarStatus}${eventTitle ? ` - ${eventTitle}` : ''}${eventDatetime ? ` at ${eventDatetime}` : ''}. ${details}`,
      })
    } else {
      setNotifyStatus({ type: 'error', message: result.error || 'Failed to send notifications' })
    }
    setIsNotifying(false)
    setActiveAgentId(null)
    agentActivity.setProcessing(false)
  }, [reviewerEmails, meetingTitle, meetingDateTime, reviewNotes, generatedDocument, agentActivity])

  const addEmail = useCallback(() => {
    const email = emailInput.trim()
    if (email && email.includes('@') && !reviewerEmails.includes(email)) {
      setReviewerEmails((prev) => [...prev, email])
      setEmailInput('')
    }
  }, [emailInput, reviewerEmails])

  const removeEmail = useCallback((email: string) => {
    setReviewerEmails((prev) => prev.filter((e) => e !== email))
  }, [])

  const handleEmailKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      addEmail()
    }
  }, [addEmail])

  const selectTemplateAndGo = useCallback((templateId: string) => {
    setSelectedTemplate(templateId)
    setActiveScreen('workspace')
  }, [])

  // --- Nav items ---
  const navItems = [
    { id: 'workspace' as const, label: 'Workspace', icon: VscFiles },
    { id: 'review' as const, label: 'Review', icon: VscGitMerge },
    { id: 'templates' as const, label: 'Templates', icon: VscSymbolFile },
    { id: 'history' as const, label: 'History', icon: VscHistory },
    { id: 'settings' as const, label: 'Settings', icon: VscSettingsGear },
  ]

  return (
    <div className="flex h-screen bg-background text-foreground font-sans">
      {/* Left Sidebar */}
      <aside className="w-56 border-r border-sidebar-border bg-sidebar flex flex-col shrink-0">
        <div className="p-4 border-b border-sidebar-border">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary flex items-center justify-center">
              <VscFileCode className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-sm font-bold font-mono text-sidebar-foreground leading-tight">ArchDocs</h1>
              <p className="text-xs text-muted-foreground font-mono">AI Design Docs</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-2 space-y-0.5">
          {navItems.map((item) => {
            const IconComp = item.icon
            const isActive = activeScreen === item.id
            return (
              <button
                key={item.id}
                onClick={() => setActiveScreen(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-mono transition-colors ${isActive ? 'bg-sidebar-accent text-sidebar-primary' : 'text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'}`}
              >
                <IconComp className="w-4 h-4 shrink-0" />
                {item.label}
                {item.id === 'review' && generatedDocument && (
                  <span className="ml-auto w-2 h-2 bg-accent rounded-full" />
                )}
                {item.id === 'history' && documentHistory.length > 0 && (
                  <span className="ml-auto text-xs text-muted-foreground">{documentHistory.length}</span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="p-3 border-t border-sidebar-border space-y-3">
          <div className="flex items-center justify-between px-1">
            <Label className="text-xs font-mono text-muted-foreground">Sample Data</Label>
            <Switch checked={sampleDataOn} onCheckedChange={setSampleDataOn} />
          </div>

          {activeAgentId && (
            <div className="px-2 py-1.5 bg-secondary text-xs font-mono text-muted-foreground flex items-center gap-2">
              <div className="w-2 h-2 bg-primary rounded-full animate-pulse" />
              <span className="truncate">
                {AGENTS.find((a) => a.id === activeAgentId)?.name ?? 'Agent'}
              </span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden flex flex-col">
        <div className="h-11 border-b border-border flex items-center justify-between px-4 bg-card shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-mono text-foreground font-bold">
              {navItems.find((n) => n.id === activeScreen)?.label ?? 'Workspace'}
            </span>
            {agentActivity.isProcessing && (
              <Badge variant="outline" className="font-mono text-xs animate-pulse border-primary text-primary">
                <Loader2 className="w-3 h-3 mr-1 animate-spin" /> Processing
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs font-mono text-muted-foreground">
            {agentActivity.isConnected && (
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-accent rounded-full" />
                Live
              </span>
            )}
            {agentActivity.activeAgentName && (
              <span className="truncate max-w-[200px]">{agentActivity.activeAgentName}</span>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          {/* ---- WORKSPACE ---- */}
          {activeScreen === 'workspace' && (
            <div className="flex h-full">
              {/* Left panel - Requirements */}
              <div className="w-1/2 border-r border-border flex flex-col">
                <div className="p-6 flex-1 overflow-y-auto">
                  <h2 className="text-lg font-bold font-mono text-foreground mb-4 flex items-center gap-2">
                    <VscFileCode className="w-5 h-5 text-primary" />
                    System Requirements
                  </h2>
                  <div className="space-y-4">
                    <Textarea
                      placeholder="Describe your system requirements here... Include components, integrations, data flows, constraints, and any technical specifications."
                      value={requirements}
                      onChange={(e) => setRequirements(e.target.value)}
                      rows={14}
                      className="bg-secondary border-border text-foreground font-mono text-sm resize-none"
                    />

                    <div>
                      <Label className="text-xs font-mono text-muted-foreground mb-1 block">Architecture Template</Label>
                      <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                        <SelectTrigger className="bg-secondary border-border font-mono text-sm">
                          <SelectValue placeholder="Select template" />
                        </SelectTrigger>
                        <SelectContent className="bg-popover border-border">
                          {TEMPLATES.map((t) => (
                            <SelectItem key={t.id} value={t.id} className="font-mono text-sm">{t.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <Button
                      onClick={handleGenerate}
                      disabled={isGenerating || !requirements.trim()}
                      className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-mono font-bold"
                    >
                      {isGenerating ? (
                        <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating...</>
                      ) : (
                        <><FileText className="mr-2 h-4 w-4" /> Generate Design Doc</>
                      )}
                    </Button>

                    {generateError && (
                      <div className="p-3 bg-destructive/10 border border-destructive/30 flex items-start gap-2">
                        <XCircle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
                        <p className="text-sm text-destructive">{generateError}</p>
                      </div>
                    )}

                    {generatedDocument && (
                      <div className="mt-4 pt-4 border-t border-border space-y-3">
                        <h3 className="text-sm font-bold font-mono text-muted-foreground">Refine Section</h3>
                        <Textarea
                          placeholder="Provide feedback to refine the document..."
                          value={refineFeedback}
                          onChange={(e) => setRefineFeedback(e.target.value)}
                          rows={3}
                          className="bg-secondary border-border text-foreground font-mono text-sm resize-none"
                        />
                        <Button
                          onClick={handleRefine}
                          disabled={isRefining || !refineFeedback.trim()}
                          variant="secondary"
                          className="w-full font-mono"
                        >
                          {isRefining ? (
                            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Refining...</>
                          ) : (
                            'Refine'
                          )}
                        </Button>
                      </div>
                    )}

                    {generatedDocument && (
                      <Button
                        variant="outline"
                        className="w-full font-mono mt-2 border-accent text-accent hover:bg-accent/10"
                        onClick={() => setActiveScreen('review')}
                      >
                        <VscGitMerge className="mr-2 w-4 h-4" /> Review & Publish
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Right panel - Preview */}
              <div className="w-1/2 flex flex-col">
                <div className="p-6 flex-1 overflow-y-auto">
                  <h2 className="text-lg font-bold font-mono text-foreground mb-4 flex items-center gap-2">
                    <VscSymbolFile className="w-5 h-5 text-accent" />
                    Document Preview
                  </h2>
                  {isGenerating ? <DocSkeleton /> : <DocumentRenderer doc={generatedDocument} />}
                </div>
              </div>
            </div>
          )}

          {/* ---- REVIEW & PUBLISH ---- */}
          {activeScreen === 'review' && (
            <>
              {!generatedDocument ? (
                <div className="flex flex-col items-center justify-center h-full py-20 text-muted-foreground">
                  <VscFileCode className="w-16 h-16 mb-4 opacity-30" />
                  <p className="text-lg font-mono">No document to review</p>
                  <p className="text-sm mt-2 opacity-60">Generate a document first in the Workspace</p>
                  <Button className="mt-6 font-mono bg-primary text-primary-foreground" onClick={() => setActiveScreen('workspace')}>
                    Go to Workspace
                  </Button>
                </div>
              ) : (
                <div className="flex h-full">
                  <div className="flex-1 border-r border-border overflow-y-auto p-6">
                    <DocumentRenderer doc={generatedDocument} />
                  </div>

                  <div className="w-[380px] overflow-y-auto p-4 space-y-4">
                    {/* GitHub Config */}
                    <Collapsible open={githubOpen} onOpenChange={setGithubOpen}>
                      <Card className="bg-card border-border">
                        <CollapsibleTrigger asChild>
                          <CardHeader className="cursor-pointer py-3 px-4">
                            <div className="flex items-center justify-between">
                              <CardTitle className="text-sm font-mono flex items-center gap-2">
                                <VscGitMerge className="w-4 h-4" style={{ color: 'hsl(190 81% 67%)' }} />
                                GitHub Config
                              </CardTitle>
                              {githubOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                            </div>
                          </CardHeader>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <CardContent className="px-4 pb-4 space-y-3">
                            <div>
                              <Label className="text-xs font-mono text-muted-foreground">Repository Name *</Label>
                              <Input placeholder="my-design-docs" value={repoName} onChange={(e) => setRepoName(e.target.value)} className="bg-secondary border-border font-mono text-sm mt-1" />
                            </div>
                            <div>
                              <Label className="text-xs font-mono text-muted-foreground">Branch</Label>
                              <Input placeholder="main" value={branch} onChange={(e) => setBranch(e.target.value)} className="bg-secondary border-border font-mono text-sm mt-1" />
                            </div>
                            <div>
                              <Label className="text-xs font-mono text-muted-foreground">File Path</Label>
                              <Input placeholder="docs/system-design.md" value={filePath} onChange={(e) => setFilePath(e.target.value)} className="bg-secondary border-border font-mono text-sm mt-1" />
                            </div>
                            <div>
                              <Label className="text-xs font-mono text-muted-foreground">Commit Message</Label>
                              <Input placeholder="Add system design document" value={commitMessage} onChange={(e) => setCommitMessage(e.target.value)} className="bg-secondary border-border font-mono text-sm mt-1" />
                            </div>
                            <Button
                              onClick={handleCommit}
                              disabled={isCommitting || !repoName}
                              className="w-full font-mono text-background hover:opacity-80"
                              style={{ backgroundColor: 'hsl(190 81% 67%)' }}
                            >
                              {isCommitting ? (
                                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Committing...</>
                              ) : (
                                <><VscGitMerge className="mr-2 w-4 h-4" /> Commit to GitHub</>
                              )}
                            </Button>

                            {commitStatus.type !== 'idle' && (
                              <div className={`p-3 flex items-start gap-2 text-xs font-mono ${commitStatus.type === 'success' ? 'bg-accent/10 border border-accent/30 text-accent' : 'bg-destructive/10 border border-destructive/30 text-destructive'}`}>
                                {commitStatus.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 shrink-0 mt-0.5" />}
                                <span className="break-all">{commitStatus.message}</span>
                              </div>
                            )}
                          </CardContent>
                        </CollapsibleContent>
                      </Card>
                    </Collapsible>

                    {/* Reviewer Panel */}
                    <Collapsible open={reviewOpen} onOpenChange={setReviewOpen}>
                      <Card className="bg-card border-border">
                        <CollapsibleTrigger asChild>
                          <CardHeader className="cursor-pointer py-3 px-4">
                            <div className="flex items-center justify-between">
                              <CardTitle className="text-sm font-mono flex items-center gap-2">
                                <VscMail className="w-4 h-4" style={{ color: 'hsl(261 100% 75%)' }} />
                                Reviewer Notifications
                              </CardTitle>
                              {reviewOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                            </div>
                          </CardHeader>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <CardContent className="px-4 pb-4 space-y-3">
                            <div>
                              <Label className="text-xs font-mono text-muted-foreground">Reviewer Emails *</Label>
                              <div className="flex gap-2 mt-1">
                                <Input
                                  type="email"
                                  placeholder="reviewer@company.com"
                                  value={emailInput}
                                  onChange={(e) => setEmailInput(e.target.value)}
                                  onKeyDown={handleEmailKeyDown}
                                  className="bg-secondary border-border font-mono text-sm flex-1"
                                />
                                <Button size="sm" variant="secondary" onClick={addEmail} className="font-mono shrink-0">
                                  <Plus className="w-4 h-4" />
                                </Button>
                              </div>
                              {reviewerEmails.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 mt-2">
                                  {reviewerEmails.map((email) => (
                                    <Badge key={email} variant="secondary" className="font-mono text-xs flex items-center gap-1 pr-1">
                                      {email}
                                      <button onClick={() => removeEmail(email)} className="hover:text-destructive ml-1">
                                        <X className="w-3 h-3" />
                                      </button>
                                    </Badge>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div>
                              <Label className="text-xs font-mono text-muted-foreground">Meeting Title</Label>
                              <Input placeholder="Design Review Meeting" value={meetingTitle} onChange={(e) => setMeetingTitle(e.target.value)} className="bg-secondary border-border font-mono text-sm mt-1" />
                            </div>
                            <div>
                              <Label className="text-xs font-mono text-muted-foreground flex items-center gap-1">
                                <VscCalendar className="w-3 h-3" /> Meeting Date/Time
                              </Label>
                              <Input type="datetime-local" value={meetingDateTime} onChange={(e) => setMeetingDateTime(e.target.value)} className="bg-secondary border-border font-mono text-sm mt-1" />
                            </div>
                            <div>
                              <Label className="text-xs font-mono text-muted-foreground">Review Notes</Label>
                              <Textarea placeholder="Additional notes for reviewers..." value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} rows={3} className="bg-secondary border-border font-mono text-sm resize-none mt-1" />
                            </div>
                            <Button
                              onClick={handleNotify}
                              disabled={isNotifying || reviewerEmails.length === 0}
                              className="w-full font-mono text-background hover:opacity-80"
                              style={{ backgroundColor: 'hsl(261 100% 75%)' }}
                            >
                              {isNotifying ? (
                                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending...</>
                              ) : (
                                <><VscMail className="mr-2 w-4 h-4" /> Notify Reviewers</>
                              )}
                            </Button>

                            {notifyStatus.type !== 'idle' && (
                              <div className={`p-3 flex items-start gap-2 text-xs font-mono ${notifyStatus.type === 'success' ? 'bg-accent/10 border border-accent/30 text-accent' : 'bg-destructive/10 border border-destructive/30 text-destructive'}`}>
                                {notifyStatus.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 shrink-0 mt-0.5" />}
                                <span className="break-all">{notifyStatus.message}</span>
                              </div>
                            )}
                          </CardContent>
                        </CollapsibleContent>
                      </Card>
                    </Collapsible>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ---- TEMPLATES ---- */}
          {activeScreen === 'templates' && (
            <div className="p-6">
              <h2 className="text-lg font-bold font-mono text-foreground mb-2">Architecture Templates</h2>
              <p className="text-sm text-muted-foreground font-mono mb-6">Choose a template to structure your system design document</p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {TEMPLATES.map((t) => {
                  const IconComp = t.icon
                  const isSelected = selectedTemplate === t.id
                  return (
                    <Card
                      key={t.id}
                      className={`bg-card border-border cursor-pointer transition-all duration-200 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 ${isSelected ? 'border-primary shadow-lg shadow-primary/10' : ''}`}
                      onClick={() => selectTemplateAndGo(t.id)}
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <div className="w-10 h-10 flex items-center justify-center bg-secondary">
                            <IconComp className="w-5 h-5 text-primary" />
                          </div>
                          {isSelected && <Badge className="bg-primary text-primary-foreground font-mono text-xs">Selected</Badge>}
                        </div>
                        <CardTitle className="text-sm font-mono mt-2">{t.name}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-xs text-muted-foreground mb-3">{t.description}</p>
                        <Badge variant="outline" className="font-mono text-xs">{t.sections} sections</Badge>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </div>
          )}

          {/* ---- HISTORY ---- */}
          {activeScreen === 'history' && (
            <>
              {documentHistory.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full py-20 text-muted-foreground">
                  <VscHistory className="w-16 h-16 mb-4 opacity-30" />
                  <p className="text-lg font-mono">No documents generated yet</p>
                  <p className="text-sm mt-2 opacity-60">Create your first doc!</p>
                  <Button className="mt-6 font-mono bg-primary text-primary-foreground" onClick={() => setActiveScreen('workspace')}>
                    Go to Workspace
                  </Button>
                </div>
              ) : (
                <div className="p-6">
                  <h2 className="text-lg font-bold font-mono text-foreground mb-4 flex items-center gap-2">
                    <VscHistory className="w-5 h-5 text-primary" />
                    Document History
                  </h2>
                  <div className="border border-border">
                    <div className="grid grid-cols-12 gap-2 px-4 py-3 bg-secondary text-xs font-mono text-muted-foreground font-bold border-b border-border">
                      <div className="col-span-5">Document Title</div>
                      <div className="col-span-2">Template</div>
                      <div className="col-span-3">Date</div>
                      <div className="col-span-2">Status</div>
                    </div>
                    {documentHistory.map((entry) => (
                      <div
                        key={entry.id}
                        className="grid grid-cols-12 gap-2 px-4 py-3 text-sm font-mono border-b border-border last:border-b-0 hover:bg-secondary/50 cursor-pointer transition-colors"
                        onClick={() => setSelectedHistoryDoc(entry)}
                      >
                        <div className="col-span-5 text-foreground truncate">{entry.title}</div>
                        <div className="col-span-2">
                          <Badge variant="outline" className="font-mono text-xs">{entry.template}</Badge>
                        </div>
                        <div className="col-span-3 text-muted-foreground text-xs">
                          {(() => {
                            try { return new Date(entry.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) }
                            catch { return entry.date }
                          })()}
                        </div>
                        <div className="col-span-2">
                          <Badge className="bg-accent/20 text-accent font-mono text-xs">{entry.status}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>

                  <Dialog open={!!selectedHistoryDoc} onOpenChange={(open) => { if (!open) setSelectedHistoryDoc(null) }}>
                    <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto bg-card border-border">
                      <DialogHeader>
                        <DialogTitle className="font-mono text-primary">{selectedHistoryDoc?.title ?? 'Document'}</DialogTitle>
                        <DialogDescription className="font-mono text-muted-foreground text-xs">
                          Generated on{' '}
                          {selectedHistoryDoc?.date
                            ? (() => { try { return new Date(selectedHistoryDoc.date).toLocaleString() } catch { return selectedHistoryDoc.date } })()
                            : 'Unknown'}
                        </DialogDescription>
                      </DialogHeader>
                      <Separator className="my-2" />
                      {selectedHistoryDoc?.document && <DocumentRenderer doc={selectedHistoryDoc.document} />}
                      <div className="flex gap-2 mt-4 pt-4 border-t border-border">
                        <Button
                          variant="secondary"
                          className="font-mono text-sm"
                          onClick={() => {
                            if (selectedHistoryDoc?.document) {
                              setGeneratedDocument(selectedHistoryDoc.document)
                              setSelectedHistoryDoc(null)
                              setActiveScreen('workspace')
                            }
                          }}
                        >
                          Open in Workspace
                        </Button>
                        <Button
                          variant="outline"
                          className="font-mono text-sm border-accent text-accent hover:bg-accent/10"
                          onClick={() => {
                            if (selectedHistoryDoc?.document) {
                              setGeneratedDocument(selectedHistoryDoc.document)
                              setSelectedHistoryDoc(null)
                              setActiveScreen('review')
                            }
                          }}
                        >
                          Review & Publish
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              )}
            </>
          )}

          {/* ---- SETTINGS ---- */}
          {activeScreen === 'settings' && (
            <div className="p-6 max-w-2xl">
              <h2 className="text-lg font-bold font-mono text-foreground mb-6 flex items-center gap-2">
                <VscSettingsGear className="w-5 h-5 text-primary" />
                Settings
              </h2>

              <Card className="bg-card border-border mb-6">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-mono">About ArchDocs AI</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground font-mono space-y-2">
                  <p>ArchDocs AI is an intelligent system design document generator powered by multiple specialized AI agents.</p>
                  <p>It analyzes your requirements, generates comprehensive architecture documents, commits them to GitHub, and notifies your team for review.</p>
                </CardContent>
              </Card>

              <Card className="bg-card border-border mb-6">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-mono">Agent Status</CardTitle>
                  <CardDescription className="text-xs font-mono">All agents powering this application</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {AGENTS.map((agent) => (
                    <div key={agent.id} className="flex items-center justify-between py-2 border-b border-border last:border-b-0">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${activeAgentId === agent.id ? 'bg-primary animate-pulse' : 'bg-accent'}`} />
                          <span className="text-sm font-mono text-foreground truncate">{agent.name}</span>
                          <Badge variant="outline" className="font-mono text-xs shrink-0">{agent.type}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground font-mono mt-0.5 ml-4">{agent.purpose}</p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <AgentActivityPanel
                isConnected={agentActivity.isConnected}
                events={agentActivity.events}
                thinkingEvents={agentActivity.thinkingEvents}
                lastThinkingMessage={agentActivity.lastThinkingMessage}
                activeAgentId={agentActivity.activeAgentId}
                activeAgentName={agentActivity.activeAgentName}
                isProcessing={agentActivity.isProcessing}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
