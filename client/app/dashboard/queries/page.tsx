"use client"

import { Fragment, Suspense, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  History,
  Leaf,
  MessageSquareText,
  Search,
  ShieldAlert,
  Sprout,
  Stethoscope,
  TestTube,
  Volume2,
  VolumeX,
  AlertTriangle,
  ExternalLink,
  Printer,
  Share2,
  Check,
} from "lucide-react"
import { apiClient, getApiBaseUrl } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { useSpeechTts } from "@/lib/use-speech-tts"

type QueryCategory = "all" | "scan" | "soil" | "chat" | "crop" | "consultation"

interface QueryRecord {
  id: string
  type: Exclude<QueryCategory, "all">
  type_label: string
  title: string
  subtitle: string
  crop?: string
  timestamp: string
  status: string
  status_label: string
  href: string
  action_href?: string
  detail?: any
}

function resolveMediaUrl(raw?: string | null): string | null {
  if (!raw) return null
  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("data:")) {
    return raw
  }
  const base = getApiBaseUrl().replace(/\/api\/v1\/?$/, "")
  return `${base}${raw.startsWith("/") ? raw : `/${raw}`}`
}

function formatDateTime(iso?: string | null, lang: string = "en"): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  const locale = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN"
  return d.toLocaleString(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function TypeIcon({ type, className }: { type: string; className?: string }) {
  switch (type) {
    case "soil":
      return <FileSpreadsheet className={className} />
    case "chat":
      return <Bot className={className} />
    case "crop":
      return <Sprout className={className} />
    case "consultation":
      return <MessageSquareText className={className} />
    default:
      return <Camera className={className} />
  }
}

function statusBadgeVariant(status: string): "success" | "warning" | "destructive" | "secondary" | "outline" {
  const s = (status || "").toLowerCase()
  if (s === "healthy" || s === "resolved" || s === "answered" || s === "recommended") return "success"
  if (s === "infected") return "destructive"
  if (s === "warning" || s === "uncertain" || s === "pending" || s === "open" || s === "insufficient") return "warning"
  return "secondary"
}

function stripMarkdown(raw?: string | null): string {
  return (raw || "")
    .replace(/^grounded response:\s*/i, "")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/[*_`~>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

function renderInlineMd(text: string) {
  const cleaned = text.replace(/^grounded response:\s*/i, "")
  const tokens = cleaned.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
  return tokens.map((token, i) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>
      )
    }
    if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      return (
        <em key={i} className="italic">
          {token.slice(1, -1)}
        </em>
      )
    }
    return <Fragment key={i}>{token}</Fragment>
  })
}

function FormattedMarkdownAnswer({ content }: { content: string }) {
  const cleanText = content.replace(/^grounded response:\s*/i, "").trim()
  const blocks = cleanText.split(/\n{2,}/)
  return (
    <div className="space-y-2.5 text-sm text-foreground leading-relaxed">
      {blocks.map((block, bIdx) => {
        const lines = block.split("\n").filter((l) => l.trim().length > 0)
        return (
          <div key={bIdx} className="space-y-1">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim()
              if (/^-{3,}$/.test(trimmed)) {
                return <hr key={lIdx} className="border-border/60 my-1.5" />
              }
              const headingMatch = trimmed.match(/^#{1,6}\s+(.+)$/)
              if (headingMatch) {
                return (
                  <p key={lIdx} className="font-semibold text-foreground pt-1">
                    {renderInlineMd(headingMatch[1].trim())}
                  </p>
                )
              }
              if (trimmed.startsWith("• ") || trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-1">
                    <span className="text-primary font-bold mt-0.5">•</span>
                    <span className="flex-1">{renderInlineMd(trimmed.slice(2).trim())}</span>
                  </div>
                )
              }
              return <p key={lIdx}>{renderInlineMd(trimmed)}</p>
            })}
          </div>
        )
      })}
    </div>
  )
}

function QueriesContent() {
  const { lang, t } = useLanguage()
  const searchParams = useSearchParams()
  const initialId = searchParams.get("id")
  const initialType = (searchParams.get("type") as QueryCategory) || "all"

  const [activeType, setActiveType] = useState<QueryCategory>(
    ["all", "scan", "soil", "chat", "crop", "consultation"].includes(initialType) ? initialType : "all"
  )
  const [searchTerm, setSearchTerm] = useState("")
  const [queries, setQueries] = useState<QueryRecord[]>([])
  const [visibleCount, setVisibleCount] = useState(15)
  const [counts, setCounts] = useState<Record<string, number>>({
    all: 0,
    scan: 0,
    soil: 0,
    chat: 0,
    crop: 0,
    consultation: 0,
  })
  const [selectedId, setSelectedId] = useState<string | null>(initialId)
  const [isLoading, setIsLoading] = useState(true)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const detailRef = useRef<HTMLDivElement>(null)
  const { speakingId, speak, stop } = useSpeechTts(lang)
  const isSpeaking = selectedId ? speakingId === selectedId : false

  useEffect(() => {
    stop()
  }, [selectedId, lang, stop])

  // Fetch full history once per language change — clicking cards or switching filters stays 0ms instant
  useEffect(() => {
    let mounted = true
    const loadAll = async () => {
      setIsLoading(true)
      try {
        const res = await apiClient.getAllQueries(lang, "all", "")
        if (!mounted) return
        const rows: QueryRecord[] = Array.isArray(res?.queries) ? res.queries : []
        setQueries(rows)
        if (res?.counts) setCounts(res.counts)

        setSelectedId((prev) => {
          if (initialId && rows.some((r) => r.id === initialId)) return initialId
          if (prev && rows.some((r) => r.id === prev)) return prev
          return rows[0]?.id || null
        })
      } catch {
        if (mounted) setQueries([])
      } finally {
        if (mounted) setIsLoading(false)
      }
    }
    loadAll()
    return () => {
      mounted = false
    }
  }, [lang])

  // Sync deep-linked ?id= if navigated externally without refetching backend
  useEffect(() => {
    if (initialId && queries.some((r) => r.id === initialId)) {
      setSelectedId(initialId)
    }
  }, [initialId, queries])

  const filteredQueries = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase()
    return queries.filter((item) => {
      if (activeType !== "all" && item.type !== activeType) return false
      if (!needle) return true
      const d = item.detail || {}
      const haystack = [
        item.id,
        item.title,
        item.subtitle,
        item.crop,
        item.type_label,
        d.question,
        d.answer,
        d.agronomic_advice,
        d.officer_response,
        d.description,
        ...(Array.isArray(d.symptoms) ? d.symptoms : []),
        ...(Array.isArray(d.organic_treatment) ? d.organic_treatment : []),
        ...(Array.isArray(d.chemical_treatment) ? d.chemical_treatment : []),
        ...(Array.isArray(d.recommended_amendments) ? d.recommended_amendments : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
      return haystack.includes(needle)
    })
  }, [queries, activeType, searchTerm])

  useEffect(() => {
    setVisibleCount(15)
  }, [activeType, searchTerm])

  useEffect(() => {
    if (filteredQueries.length === 0) return
    setSelectedId((prev) => {
      if (prev && filteredQueries.some((q) => q.id === prev)) return prev
      return filteredQueries[0].id
    })
  }, [filteredQueries])

  const visibleQueries = useMemo(
    () => filteredQueries.slice(0, visibleCount),
    [filteredQueries, visibleCount]
  )

  const selectedItem = useMemo(
    () => filteredQueries.find((q) => q.id === selectedId) || queries.find((q) => q.id === selectedId) || null,
    [filteredQueries, queries, selectedId]
  )

  const handleSelectQuery = (item: QueryRecord) => {
    setSelectedId(item.id)
    if (typeof window !== "undefined") {
      const nextUrl = `/dashboard/queries?id=${encodeURIComponent(item.id)}${activeType !== "all" ? `&type=${encodeURIComponent(activeType)}` : ""}`
      window.history.replaceState(null, "", nextUrl)
      if (window.innerWidth < 1024) {
        setTimeout(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60)
      }
    }
  }

  const filterTabs: Array<{ key: QueryCategory; label: string }> = [
    { key: "all", label: t("queries.filterAll") },
    { key: "scan", label: t("queries.filterScan") },
    { key: "soil", label: t("queries.filterSoil") },
    { key: "chat", label: t("queries.filterChat") },
    { key: "crop", label: t("queries.filterCrop") },
    { key: "consultation", label: t("queries.filterConsultation") },
  ]

  const speakScanSummary = (item: QueryRecord) => {
    if (speakingId === item.id) {
      stop()
      return
    }
    const d = item.detail || {}
    if (item.type === "scan") {
      const parts = [
        item.title,
        ...(d.symptoms || []),
        ...(d.causes || []),
        ...(d.organic_treatment || []),
        ...(d.chemical_treatment || []),
        ...(d.prevention || []),
      ].filter(Boolean)
      speak(item.id, parts.join(". "))
    } else if (item.type === "chat") {
      speak(item.id, `${d.question || ""}. ${d.answer || ""}`)
    } else if (item.type === "soil") {
      const parts = [item.title, ...(d.recommended_amendments || [])].filter(Boolean)
      speak(item.id, parts.join(". "))
    } else if (item.type === "crop") {
      speak(item.id, `${d.display_name || item.title}. ${d.agronomic_advice || ""}`)
    } else if (item.type === "consultation") {
      speak(item.id, `${item.title}. ${d.officer_response || d.description || ""}`)
    }
  }

  const handleShareOrCopy = async (item: QueryRecord) => {
    const d = item.detail || {}
    const lines: string[] = [
      `KrishiMitra AI — ${item.type_label} (${item.id})`,
      item.title,
      item.subtitle,
    ]
    if (item.type === "scan") {
      if (d.symptoms?.length) lines.push(`${t("queries.symptomsTitle")}: ${d.symptoms.join("; ")}`)
      if (d.organic_treatment?.length) lines.push(`${t("queries.organicTitle")}: ${d.organic_treatment.join("; ")}`)
      if (d.chemical_treatment?.length) lines.push(`${t("queries.chemicalTitle")}: ${d.chemical_treatment.join("; ")}`)
    } else if (item.type === "soil") {
      if (d.recommended_amendments?.length) lines.push(`${t("queries.amendmentsTitle")}: ${d.recommended_amendments.join("; ")}`)
    } else if (item.type === "chat") {
      lines.push(`${t("queries.questionAsked")}: ${d.question || ""}`)
      lines.push(`${t("queries.aiAnswer")}: ${stripMarkdown(d.answer || "")}`)
    } else if (item.type === "crop") {
      if (d.fertilizer_plan?.length) {
        lines.push(
          `${t("queries.fertilizerPlanTitle")}: ` +
            d.fertilizer_plan.map((f: any) => `${f.fertilizer}: ${f.quantity_kg_per_acre} kg/acre`).join("; ")
        )
      }
      if (d.agronomic_advice) lines.push(d.agronomic_advice)
    } else if (item.type === "consultation" && d.officer_response) {
      lines.push(`${t("queries.officerReply")}: ${d.officer_response}`)
    }

    const shareText = lines.filter(Boolean).join("\n")
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: item.title, text: shareText })
        return
      }
    } catch {}
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareText)
        setCopiedId(item.id)
        setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 2000)
      }
    } catch {}
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div className="space-y-1">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary transition-colors mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t("queries.backToDashboard")}
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground flex items-center gap-2">
              <History className="w-7 h-7 text-primary" />
              {t("queries.pageTitle")}
            </h1>
            <Badge variant="secondary" className="text-xs font-semibold">
              {counts.all ?? queries.length}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">{t("queries.pageSubtitle")}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/dashboard/disease-detection?camera=1">
            <Button size="sm" className="rounded-xl gap-1.5">
              <Camera className="w-4 h-4" />
              {t("dashboard.scanCropCTA")}
            </Button>
          </Link>
          <Link href="/dashboard/chatbot">
            <Button size="sm" variant="outline" className="rounded-xl gap-1.5">
              <Bot className="w-4 h-4" />
              {t("dashboard.askQuestionCTA")}
            </Button>
          </Link>
        </div>
      </div>

      {/* Filter Pills + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2 pb-1">
          {filterTabs.map((tab) => {
            const countVal = counts[tab.key] ?? 0
            const active = activeType === tab.key
            return (
              <Button
                key={tab.key}
                size="sm"
                variant={active ? "default" : "outline"}
                onClick={() => setActiveType(tab.key)}
                className="rounded-full text-xs flex-shrink-0 gap-1.5"
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {countVal}
                </span>
              </Button>
            )
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t("queries.searchPlaceholder")}
            className="pl-9 rounded-xl h-9 text-sm"
          />
        </div>
      </div>

      {/* Master-Detail Content */}
      {isLoading ? (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <div className="lg:col-span-7">
            <Skeleton className="h-96 rounded-2xl" />
          </div>
        </div>
      ) : filteredQueries.length === 0 ? (
        <Card className="border-border/60">
          <CardContent className="p-8">
            <EmptyState
              icon={History}
              title={t("queries.emptyTitle")}
              description={t("queries.emptyDesc")}
              actionLabel={t("dashboard.scanCropCTA")}
              actionHref="/dashboard/disease-detection?camera=1"
              actionIcon={Camera}
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Clickable Scrollable Queries List */}
          <div className="lg:col-span-5 lg:max-h-[calc(100vh-14.5rem)] lg:overflow-y-auto lg:pr-1.5 space-y-2.5 print:hidden">
            {visibleQueries.map((item) => {
              const isSelected = selectedItem?.id === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectQuery(item)}
                  className={`w-full text-left flex items-start gap-3.5 p-4 rounded-2xl border transition-all ${
                    isSelected
                      ? "bg-primary/5 border-primary shadow-sm ring-1 ring-primary/30"
                      : "bg-card border-border/60 hover:bg-muted/40 hover:border-primary/40"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-primary/10 text-primary border-primary/20"
                    }`}
                  >
                    <TypeIcon type={item.type} className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {item.type_label} · {item.id}
                      </span>
                      <Badge variant={statusBadgeVariant(item.status)} className="text-[10px]">
                        {item.status_label}
                      </Badge>
                    </div>
                    <p className="text-sm font-semibold text-foreground line-clamp-1">{item.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{stripMarkdown(item.subtitle)}</p>
                    <p className="text-[11px] text-muted-foreground mt-1.5">
                      {formatDateTime(item.timestamp, lang)}
                    </p>
                  </div>
                </button>
              )
            })}
            {filteredQueries.length > visibleCount && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full rounded-xl text-xs"
                onClick={() => setVisibleCount((c) => c + 15)}
              >
                {lang === "mr"
                  ? `आणखी दाखवा (${filteredQueries.length - visibleCount} बाकी)`
                  : lang === "hi"
                    ? `और देखें (${filteredQueries.length - visibleCount} शेष)`
                    : `Show More (${filteredQueries.length - visibleCount} remaining)`}
              </Button>
            )}
          </div>

          {/* Right Column: Full Saved Information for Clicked Query */}
          <div ref={detailRef} className="lg:col-span-7 lg:sticky lg:top-6">
            {!selectedItem ? (
              <Card className="border-border/60">
                <CardContent className="p-10 text-center text-sm text-muted-foreground">
                  {t("queries.selectPrompt")}
                </CardContent>
              </Card>
            ) : (
              <Card className="border-border/60 bg-card shadow-sm">
                <CardHeader className="border-b border-border/50 pb-4">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="text-xs gap-1">
                          <TypeIcon type={selectedItem.type} className="w-3 h-3" />
                          {selectedItem.type_label}
                        </Badge>
                        <Badge variant={statusBadgeVariant(selectedItem.status)} className="text-xs">
                          {selectedItem.status_label}
                        </Badge>
                        <span className="text-xs text-muted-foreground font-mono">{selectedItem.id}</span>
                      </div>
                      <CardTitle className="text-xl pt-1">{selectedItem.title}</CardTitle>
                      <CardDescription>{formatDateTime(selectedItem.timestamp, lang)}</CardDescription>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 print:hidden">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => speakScanSummary(selectedItem)}
                        className="rounded-xl gap-1.5"
                      >
                        {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                        {isSpeaking ? t("queries.stopAudio") : t("queries.listenAudio")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleShareOrCopy(selectedItem)}
                        className="rounded-xl gap-1.5"
                      >
                        {copiedId === selectedItem.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
                        {copiedId === selectedItem.id ? t("queries.copiedSummary") : t("queries.shareSummary")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => typeof window !== "undefined" && window.print()}
                        className="rounded-xl gap-1.5"
                      >
                        <Printer className="w-4 h-4" />
                        {t("queries.printReport")}
                      </Button>
                      {selectedItem.action_href && (
                        <Link href={selectedItem.action_href}>
                          <Button size="sm" variant="secondary" className="rounded-xl gap-1">
                            {t("queries.openTool")}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-5 space-y-5">
                  {/* 1. DISEASE SCAN DETAILS */}
                  {selectedItem.type === "scan" && selectedItem.detail && (
                    <>
                      {resolveMediaUrl(selectedItem.detail.image_path) && (
                        <div className="rounded-2xl overflow-hidden border border-border/60 bg-muted/20 max-h-64 flex items-center justify-center">
                          <img
                            src={resolveMediaUrl(selectedItem.detail.image_path) || ""}
                            alt={selectedItem.title}
                            className="max-h-64 w-auto object-contain"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
                          <p className="text-[11px] text-muted-foreground">{t("queries.confidenceLabel")}</p>
                          <p className="text-lg font-bold text-foreground">
                            {Math.round((selectedItem.detail.confidence || 0) * 100)}%
                          </p>
                        </div>
                        {typeof selectedItem.detail.affected_area_pct === "number" && (
                          <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
                            <p className="text-[11px] text-muted-foreground">{t("queries.affectedArea")}</p>
                            <p className="text-lg font-bold text-foreground">
                              {selectedItem.detail.affected_area_pct}%
                            </p>
                          </div>
                        )}
                        <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
                          <p className="text-[11px] text-muted-foreground">{t("common.status")}</p>
                          <p className="text-sm font-bold text-foreground capitalize pt-1">
                            {selectedItem.status_label}
                          </p>
                        </div>
                      </div>

                      {selectedItem.detail.message && (
                        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-foreground">
                          {selectedItem.detail.message}
                        </div>
                      )}

                      {[
                        {
                          key: "symptoms",
                          label: t("queries.symptomsTitle"),
                          icon: Leaf,
                          items: selectedItem.detail.symptoms,
                          tone: "text-emerald-700 dark:text-emerald-300",
                        },
                        {
                          key: "causes",
                          label: t("queries.causesTitle"),
                          icon: AlertTriangle,
                          items: selectedItem.detail.causes,
                          tone: "text-amber-700 dark:text-amber-300",
                        },
                        {
                          key: "organic",
                          label: t("queries.organicTitle"),
                          icon: Sprout,
                          items: selectedItem.detail.organic_treatment,
                          tone: "text-green-700 dark:text-green-300",
                        },
                        {
                          key: "chemical",
                          label: t("queries.chemicalTitle"),
                          icon: TestTube,
                          items: selectedItem.detail.chemical_treatment,
                          tone: "text-blue-700 dark:text-blue-300",
                        },
                        {
                          key: "prevention",
                          label: t("queries.preventionTitle"),
                          icon: ShieldAlert,
                          items: selectedItem.detail.prevention,
                          tone: "text-primary",
                        },
                      ].map(
                        (sec) =>
                          Array.isArray(sec.items) &&
                          sec.items.length > 0 && (
                            <div key={sec.key} className="space-y-2">
                              <h4 className={`text-xs font-bold uppercase tracking-wide flex items-center gap-1.5 ${sec.tone}`}>
                                <sec.icon className="w-4 h-4" />
                                {sec.label}
                              </h4>
                              <ul className="space-y-1.5 pl-4 list-disc text-sm text-foreground/90">
                                {sec.items.map((line: string, i: number) => (
                                  <li key={i}>{line}</li>
                                ))}
                              </ul>
                            </div>
                          )
                      )}
                    </>
                  )}

                  {/* 2. SOIL HEALTH CARD DETAILS */}
                  {selectedItem.type === "soil" && selectedItem.detail && (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div className="p-3.5 rounded-xl bg-primary/10 border border-primary/20">
                          <p className="text-[11px] text-muted-foreground">{t("queries.soilScore")}</p>
                          <p className="text-2xl font-bold text-primary">
                            {selectedItem.detail.soil_health_score ?? "—"}/100
                          </p>
                          {selectedItem.detail.health_grade && (
                            <p className="text-xs font-medium text-foreground mt-0.5">
                              {selectedItem.detail.health_grade}
                            </p>
                          )}
                        </div>
                        <div className="p-3.5 rounded-xl bg-muted/40 border border-border/50">
                          <p className="text-[11px] text-muted-foreground">{t("auth.districtLabel")}</p>
                          <p className="text-sm font-bold text-foreground mt-1">
                            {selectedItem.detail.district || "Maharashtra"}
                          </p>
                          {selectedItem.detail.dominant_soil && (
                            <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                              {selectedItem.detail.dominant_soil}
                            </p>
                          )}
                        </div>
                        {selectedItem.detail.agro_zone && (
                          <div className="p-3.5 rounded-xl bg-muted/40 border border-border/50 col-span-2 sm:col-span-1">
                            <p className="text-[11px] text-muted-foreground">Agro-Zone</p>
                            <p className="text-xs font-semibold text-foreground mt-1">
                              {selectedItem.detail.agro_zone}
                            </p>
                          </div>
                        )}
                      </div>

                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2.5 flex items-center gap-1.5">
                          <TestTube className="w-4 h-4 text-primary" />
                          {t("queries.nutrientProfile")}
                        </h4>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                          {[
                            { label: "N (kg/ha)", val: selectedItem.detail.extracted_values?.nitrogen_kg_ha },
                            { label: "P (kg/ha)", val: selectedItem.detail.extracted_values?.phosphorus_kg_ha },
                            { label: "K (kg/ha)", val: selectedItem.detail.extracted_values?.potassium_kg_ha },
                            { label: "pH", val: selectedItem.detail.extracted_values?.ph },
                            { label: "OC (%)", val: selectedItem.detail.extracted_values?.organic_carbon_percent },
                            { label: "EC (dS/m)", val: selectedItem.detail.extracted_values?.ec },
                            { label: "S (ppm)", val: selectedItem.detail.extracted_values?.sulphur_ppm },
                            { label: "Zn (ppm)", val: selectedItem.detail.extracted_values?.zinc_ppm },
                            { label: "Fe (ppm)", val: selectedItem.detail.extracted_values?.iron_ppm },
                            { label: "B (ppm)", val: selectedItem.detail.extracted_values?.boron_ppm },
                          ]
                            .filter((n) => n.val !== null && n.val !== undefined)
                            .map((n) => (
                              <div key={n.label} className="p-2.5 rounded-xl bg-muted/40 border border-border/50 text-center">
                                <p className="text-[11px] text-muted-foreground">{n.label}</p>
                                <p className="text-sm font-bold text-foreground mt-0.5">{n.val}</p>
                              </div>
                            ))}
                        </div>
                      </div>

                      {Array.isArray(selectedItem.detail.recommended_amendments) &&
                        selectedItem.detail.recommended_amendments.length > 0 && (
                          <div className="space-y-2">
                            <h4 className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4" />
                              {t("queries.amendmentsTitle")}
                            </h4>
                            <ul className="space-y-1.5 pl-4 list-disc text-sm text-foreground/90">
                              {selectedItem.detail.recommended_amendments.map((item: string, idx: number) => (
                                <li key={idx}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                      {Array.isArray(selectedItem.detail.suggested_crops) &&
                        selectedItem.detail.suggested_crops.length > 0 && (
                          <div className="space-y-2">
                            <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                              {t("queries.suitableCropsTitle")}
                            </h4>
                            <div className="flex flex-wrap gap-2">
                              {selectedItem.detail.suggested_crops.map((cropName: string, idx: number) => (
                                <Badge key={idx} variant="secondary" className="text-xs">
                                  {cropName}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                    </>
                  )}

                  {/* 3. AI CHATBOT QUERY DETAILS */}
                  {selectedItem.type === "chat" && selectedItem.detail && (
                    <>
                      <div className="p-4 rounded-2xl bg-primary/5 border border-primary/20 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wide text-primary">
                            {t("queries.questionAsked")}
                          </span>
                          {selectedItem.detail.crop_context && (
                            <Badge variant="outline" className="text-xs">
                              {selectedItem.detail.crop_context}
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm font-medium text-foreground whitespace-pre-wrap">
                          {selectedItem.detail.question}
                        </p>
                      </div>

                      <div className="p-4 rounded-2xl bg-muted/40 border border-border/60 space-y-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                          <Bot className="w-4 h-4" />
                          {t("queries.aiAnswer")}
                        </span>
                        <FormattedMarkdownAnswer content={selectedItem.detail.answer || selectedItem.subtitle} />
                      </div>

                      {Array.isArray(selectedItem.detail.sources) && selectedItem.detail.sources.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                            {t("queries.sourcesLabel")}
                          </h4>
                          <div className="grid sm:grid-cols-2 gap-2">
                            {selectedItem.detail.sources.map((src: any, idx: number) => (
                              <div key={idx} className="p-2.5 rounded-xl bg-background border border-border/60 text-xs flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-semibold text-foreground truncate">{src.title}</p>
                                  {src.section && <p className="text-muted-foreground truncate">{src.section}</p>}
                                </div>
                                {src.url && (
                                  <a href={src.url} target="_blank" rel="noreferrer" className="text-primary flex-shrink-0">
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </a>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* 4. CROP ADVISORY & FERTILIZER DETAILS */}
                  {selectedItem.type === "crop" && selectedItem.detail && (
                    <>
                      <div className="grid sm:grid-cols-3 gap-3">
                        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                          <p className="text-[11px] text-muted-foreground">{t("queries.topRecommendation")}</p>
                          <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                            {selectedItem.detail.display_name || selectedItem.detail.top_crop}
                          </p>
                        </div>
                        {selectedItem.detail.record_kind === "fertilizer" ? (
                          <div className="p-3.5 rounded-xl bg-muted/40 border border-border/50">
                            <p className="text-[11px] text-muted-foreground">{t("queries.growthStageLabel")}</p>
                            <p className="text-sm font-bold text-foreground mt-1 capitalize">
                              {selectedItem.detail.growth_stage || selectedItem.detail.irrigation || "—"}
                            </p>
                          </div>
                        ) : (
                          <div className="p-3.5 rounded-xl bg-muted/40 border border-border/50">
                            <p className="text-[11px] text-muted-foreground">{t("queries.confidenceLabel")}</p>
                            <p className="text-lg font-bold text-foreground mt-0.5">
                              {selectedItem.detail.confidence_pct ?? "—"}%
                            </p>
                          </div>
                        )}
                        <div className="p-3.5 rounded-xl bg-muted/40 border border-border/50">
                          <p className="text-[11px] text-muted-foreground">{t("auth.districtLabel")}</p>
                          <p className="text-sm font-bold text-foreground mt-1">
                            {selectedItem.detail.district || "Maharashtra"}
                          </p>
                        </div>
                      </div>

                      {selectedItem.detail.deficit && Object.keys(selectedItem.detail.deficit).length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                            {t("queries.nutrientDeficitTitle")}
                          </h4>
                          <div className="flex flex-wrap gap-2">
                            {Object.entries(selectedItem.detail.deficit).map(([k, v]: [string, any]) => (
                              <Badge key={k} variant="outline" className="text-xs">
                                {k}: {String(v)}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {Array.isArray(selectedItem.detail.fertilizer_plan) && selectedItem.detail.fertilizer_plan.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                            {t("queries.fertilizerPlanTitle")}
                          </h4>
                          <div className="space-y-2">
                            {selectedItem.detail.fertilizer_plan.map((dose: any, idx: number) => (
                              <div key={idx} className="p-3 rounded-xl border border-border/60 bg-background/60 flex items-start justify-between gap-3">
                                <div>
                                  <p className="text-sm font-semibold text-foreground">{dose.fertilizer}</p>
                                  {dose.timing && <p className="text-xs text-muted-foreground mt-0.5">{dose.timing}</p>}
                                  {dose.nutrient_supplied && (
                                    <p className="text-[11px] text-primary mt-0.5">{dose.nutrient_supplied}</p>
                                  )}
                                </div>
                                <div className="text-right flex-shrink-0">
                                  <Badge variant="secondary" className="text-xs font-bold">
                                    {dose.quantity_kg_per_acre} kg/acre
                                  </Badge>
                                  {dose.bags_label && (
                                    <p className="text-[11px] text-muted-foreground mt-1">{dose.bags_label}</p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {selectedItem.detail.inputs && (
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2">
                            {t("queries.inputParams")}
                          </h4>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {[
                              { k: "N", v: selectedItem.detail.inputs.nitrogen },
                              { k: "P", v: selectedItem.detail.inputs.phosphorus },
                              { k: "K", v: selectedItem.detail.inputs.potassium },
                              { k: "pH", v: selectedItem.detail.inputs.ph },
                              { k: "Temp (°C)", v: selectedItem.detail.inputs.temperature },
                              { k: "Humidity (%)", v: selectedItem.detail.inputs.humidity },
                              { k: "Rain (mm)", v: selectedItem.detail.inputs.rainfall },
                            ]
                              .filter((x) => x.v !== null && x.v !== undefined)
                              .map((x) => (
                                <div key={x.k} className="p-2.5 rounded-xl bg-muted/40 border border-border/50 text-center">
                                  <p className="text-[11px] text-muted-foreground">{x.k}</p>
                                  <p className="text-sm font-bold text-foreground">{x.v}</p>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}

                      {selectedItem.detail.agronomic_advice && (
                        <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 text-sm text-foreground">
                          {selectedItem.detail.agronomic_advice}
                        </div>
                      )}

                      {Array.isArray(selectedItem.detail.rankings) && selectedItem.detail.rankings.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                            {t("queries.suitableCropsTitle")}
                          </h4>
                          <div className="space-y-2">
                            {selectedItem.detail.rankings.map((rk: any, idx: number) => (
                              <div key={idx} className="p-3 rounded-xl border border-border/50 bg-background/60 flex items-start justify-between gap-3">
                                <div>
                                  <p className="text-sm font-semibold text-foreground">
                                    #{idx + 1} {rk.displayName || rk.crop}
                                  </p>
                                  {rk.match_reason && <p className="text-xs text-muted-foreground mt-0.5">{rk.match_reason}</p>}
                                </div>
                                <Badge variant="secondary" className="text-xs flex-shrink-0">
                                  {typeof rk.probability === "number"
                                    ? `${Math.round(rk.probability <= 1 ? rk.probability * 100 : rk.probability)}%`
                                    : "Match"}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* 5. OFFICER CONSULTATION DETAILS */}
                  {selectedItem.type === "consultation" && selectedItem.detail && (
                    <>
                      {resolveMediaUrl(selectedItem.detail.image_url) && (
                        <div className="rounded-2xl overflow-hidden border border-border/60 bg-muted/20 max-h-60 flex items-center justify-center">
                          <img
                            src={resolveMediaUrl(selectedItem.detail.image_url) || ""}
                            alt={selectedItem.title}
                            className="max-h-60 w-auto object-contain"
                          />
                        </div>
                      )}

                      <div className="p-4 rounded-2xl bg-muted/40 border border-border/50 space-y-1.5">
                        <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                          {t("queries.farmerNote")}
                        </span>
                        <p className="text-sm text-foreground whitespace-pre-wrap">
                          {selectedItem.detail.description}
                        </p>
                      </div>

                      {selectedItem.detail.officer_response ? (
                        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5">
                          <span className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                            <Stethoscope className="w-4 h-4" />
                            {t("queries.officerReply")}
                          </span>
                          <p className="text-sm text-foreground whitespace-pre-wrap">
                            {selectedItem.detail.officer_response}
                          </p>
                        </div>
                      ) : (
                        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-200">
                          {t("queries.awaitingReply")}
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function AllQueriesPage() {
  const { isInitialized } = useLanguage()
  return (
    <DashboardLayout>
      {!isInitialized ? (
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : (
        <Suspense fallback={<div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto"><Skeleton className="h-96 rounded-2xl" /></div>}>
          <QueriesContent />
        </Suspense>
      )}
    </DashboardLayout>
  )
}
