"use client"

import { useState, useRef, useEffect, useMemo, Fragment } from "react"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Bot,
  Send,
  Mic,
  MicOff,
  ImagePlus,
  Sparkles,
  User,
  Leaf,
  Copy,
  X,
  Volume2,
  VolumeX,
  ExternalLink,
  RotateCcw,
  MapPin
} from "lucide-react"
import { cn } from "@/lib/utils"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { Language } from "@/lib/i18n"
import { useSpeechTts } from "@/lib/use-speech-tts"

interface SourceItem {
  title: string
  section?: string
  url?: string
}

interface ImageDiagnosisMeta {
  crop: string
  disease_name: string
  confidence: number
  severity?: string
  is_uncertain?: boolean
}

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
  language?: string
  sources?: SourceItem[]
  refused?: boolean
  imageUrl?: string
  imageDiagnosis?: ImageDiagnosisMeta
}

const suggestedQuestionsByLang: Record<Language, Array<{ text: string; category: string }>> = {
  mr: [
    { text: "संत्रा बागेवरील देवी (कँकर) रोग आणि फळगळ नियंत्रणासाठी कोणती फवारणी करावी?", category: "संत्रा" },
    { text: "टोमॅटोवरील करपा रोगासाठी कोणती औषधे वापरावीत?", category: "रोग नियंत्रण" },
    { text: "द्राक्षांवर भुरी रोगाचे नियंत्रण कसे करावे?", category: "द्राक्ष बाग" },
    { text: "सोयाबीन किंवा मका पिकासाठी खत व्यवस्थापन कसे करावे?", category: "खत नियोजन" }
  ],
  hi: [
    { text: "संतरा में कैंकर रोग और फल झड़ने की रोकथाम के लिए क्या छिड़काव करें?", category: "संतरा" },
    { text: "टमाटर के अगेती झुलसा रोग के लिए कौन सी दवा उपयोगी है?", category: "रोग नियंत्रण" },
    { text: "अंगूर में चूर्णिल आसिता (पाउडरी मिल्ड्यू) की रोकथाम कैसे करें?", category: "अंगूर" },
    { text: "सोयाबीन या मक्का में संतुलित खाद प्रबंधन कैसे करें?", category: "उर्वरक" }
  ],
  en: [
    { text: "How to manage Citrus Canker and fruit drop in Nagpur Santra orange orchards?", category: "Orange" },
    { text: "What is the recommended treatment for Tomato Early Blight?", category: "Disease" },
    { text: "How to control Powdery Mildew in grapes effectively?", category: "Vineyard" },
    { text: "Best NPK fertilizer schedule for Soybean and Cotton in Vidarbha?", category: "Advisory" }
  ]
}

function renderInlineMarkdown(text: string) {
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

function FormattedChatMessage({ content, isUser }: { content: string; isUser: boolean }) {
  if (isUser) {
    return <p className="text-sm whitespace-pre-wrap leading-relaxed">{content}</p>
  }
  const cleanText = content.replace(/^grounded response:\s*/i, "").trim()
  const blocks = cleanText.split(/\n{2,}/)
  return (
    <div className="space-y-2.5 text-sm leading-relaxed">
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
                    {renderInlineMarkdown(headingMatch[1].trim())}
                  </p>
                )
              }
              const isBullet = trimmed.startsWith("• ") || trimmed.startsWith("- ") || trimmed.startsWith("* ")
              if (isBullet) {
                const body = trimmed.slice(2).trim()
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-1">
                    <span className="text-primary font-bold mt-0.5">•</span>
                    <span className="flex-1">{renderInlineMarkdown(body)}</span>
                  </div>
                )
              }
              return <p key={lIdx}>{renderInlineMarkdown(trimmed)}</p>
            })}
          </div>
        )
      })}
    </div>
  )
}

export default function ChatbotPage() {
  const { language, setLanguage, t } = useLanguage()
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [isRecording, setIsRecording] = useState(false)
  const [isTyping, setIsTyping] = useState(false)
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [farmerDistrict, setFarmerDistrict] = useState<string>("")
  const [farmerCrops, setFarmerCrops] = useState<string[]>([])
  const [historyLoaded, setHistoryLoaded] = useState(false)
  const tts = useSpeechTts(language)
  const speakingMessageId = tts.speakingId
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const recognitionRef = useRef<any>(null)

  const buildWelcomeMessage = (lang: Language, dist?: string, crops?: string[]): Message => {
    const cropStr = crops && crops.length > 0 ? crops.slice(0, 2).join(", ") : ""
    const contextSuffix =
      dist && cropStr
        ? lang === "mr"
          ? ` (${dist} · ${cropStr})`
          : lang === "hi"
            ? ` (${dist} · ${cropStr})`
            : ` (${dist} · ${cropStr})`
        : ""
    return {
      id: "welcome-1",
      role: "assistant",
      content: `${t("chatbot.welcomeMessage")}${contextSuffix}`,
      timestamp: new Date(),
    }
  }

  // Load persisted chat history & farmer profile context once on mount
  useEffect(() => {
    let active = true
    const init = async () => {
      let dist = ""
      let crops: string[] = []
      try {
        const storedUser = typeof window !== "undefined" ? localStorage.getItem("krishimitra_user") : null
        if (storedUser) {
          const u = JSON.parse(storedUser)
          dist = u.district || ""
          if (Array.isArray(u.crops)) crops = u.crops
        }
      } catch {
        // ignore parse errors
      }

      try {
        const hist = await apiClient.getChatHistory()
        if (!active) return
        if (hist.district) dist = hist.district
        if (Array.isArray(hist.farmer_crops) && hist.farmer_crops.length > 0) {
          crops = hist.farmer_crops
        }
        setFarmerDistrict(dist)
        setFarmerCrops(crops)

        if (Array.isArray(hist.messages) && hist.messages.length > 0) {
          const loaded: Message[] = hist.messages.map((m: any) => ({
            id: `hist-${m.id}`,
            role: m.role === "user" ? "user" : "assistant",
            content: m.content,
            timestamp: m.created_at ? new Date(m.created_at) : new Date(),
            language: m.language,
            sources: m.sources || [],
          }))
          setMessages(loaded)
        } else {
          setMessages([buildWelcomeMessage(language, dist, crops)])
        }
      } catch {
        if (!active) return
        setFarmerDistrict(dist)
        setFarmerCrops(crops)
        setMessages([buildWelcomeMessage(language, dist, crops)])
      } finally {
        if (active) setHistoryLoaded(true)
      }
    }
    init()
    return () => {
      active = false
    }
  }, [])

  // Update only the welcome bubble when language changes—preserve real chat messages!
  useEffect(() => {
    if (!historyLoaded) return
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === "welcome-1") {
        return [buildWelcomeMessage(language, farmerDistrict, farmerCrops)]
      }
      return prev
    })
  }, [language])

  // Prefill query input when navigated from Disease Scanner ("Ask KrishiMitra AI")
  useEffect(() => {
    if (typeof window === "undefined") return
    const q = new URLSearchParams(window.location.search).get("q")
    if (q && q.trim()) {
      setInput(q.trim())
    }
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isTyping])

  // Voice Speech-to-Text (STT) with proper stop handling
  const toggleRecording = () => {
    if (typeof window === "undefined") return
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) {
      alert(t("chatbot.sttUnavailable"))
      return
    }

    if (isRecording) {
      try {
        recognitionRef.current?.stop()
      } catch {
        // ignore stop error
      }
      setIsRecording(false)
      return
    }

    try {
      const recognition = new SpeechRecognition()
      recognition.lang = language === "mr" ? "mr-IN" : language === "hi" ? "hi-IN" : "en-IN"
      recognition.continuous = false
      recognition.interimResults = false

      recognition.onstart = () => setIsRecording(true)
      recognition.onend = () => setIsRecording(false)
      recognition.onerror = () => setIsRecording(false)
      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript
        if (transcript) {
          setInput(transcript)
        }
      }
      recognitionRef.current = recognition
      recognition.start()
    } catch {
      setIsRecording(false)
    }
  }

  // Voice Text-to-Speech (TTS)
  const toggleSpeech = (id: string, text: string) => {
    tts.speak(id, text)
  }

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text.replace(/^#{1,6}\s*/gm, "").replace(/\*\*|\*/g, ""))
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const handleNewChat = async () => {
    tts.stop()
    try {
      await apiClient.startNewChat()
    } catch {
      // ignore if guest
    }
    setMessages([buildWelcomeMessage(language, farmerDistrict, farmerCrops)])
  }

  const handleSend = async () => {
    if (!input.trim() && !selectedFile) return

    const userText = input.trim()
    const fileToUpload = selectedFile
    const previewUrl = selectedImage || undefined
    const primaryCrop = farmerCrops[0] || undefined

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content:
        userText ||
        (language === "mr"
          ? "पानाचा फोटो तपासणीसाठी पाठवला"
          : language === "hi"
            ? "पत्ती की फोटो जांच के लिए भेजी"
            : "Uploaded crop/leaf photo for analysis"),
      timestamp: new Date(),
      language,
      imageUrl: previewUrl,
    }

    setMessages((prev) => [...prev, userMessage])
    setInput("")
    setSelectedImage(null)
    setSelectedFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
    setIsTyping(true)

    try {
      const res = fileToUpload
        ? await apiClient.sendChatImageMessage(fileToUpload, userText, language, primaryCrop)
        : await apiClient.sendChatMessage(userText, language, primaryCrop)

      const aiResponse: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: res.reply || t("common.noData"),
        timestamp: new Date(),
        sources: res.sources || [],
        refused: res.refused || false,
        imageDiagnosis: res.image_diagnosis || undefined,
      }
      setMessages((prev) => [...prev, aiResponse])
    } catch {
      const errorResponse: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: `⚠️ ${t("chatbot.serverError")}`,
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, errorResponse])
    } finally {
      setIsTyping(false)
    }
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setSelectedFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setSelectedImage(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const suggestedQuestions = useMemo(() => {
    const base = suggestedQuestionsByLang[language] || suggestedQuestionsByLang.mr
    if (!farmerCrops.length) return base
    const mainCrop = farmerCrops[0]
    if (mainCrop.toLowerCase().includes("orange") || mainCrop.toLowerCase().includes("citrus")) {
      return base
    }
    const personalized =
      language === "mr"
        ? { text: `${farmerDistrict || "महाराष्ट्र"} मध्ये ${mainCrop} पिकाचे रोग आणि खत व्यवस्थापन कसे करावे?`, category: mainCrop }
        : language === "hi"
          ? { text: `${farmerDistrict || "महाराष्ट्र"} में ${mainCrop} की फसल के रोग और खाद प्रबंधन की सलाह दें।`, category: mainCrop }
          : { text: `Best disease prevention & fertilizer plan for ${mainCrop} in ${farmerDistrict || "Maharashtra"}?`, category: mainCrop }
    return [personalized, ...base.slice(0, 3)]
  }, [language, farmerDistrict, farmerCrops])

  return (
    <DashboardLayout>
      <div className="h-[calc(100vh-4rem)] lg:h-screen flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-border bg-background/95 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-2 max-w-4xl mx-auto">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Bot className="w-6 h-6 text-primary" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-semibold text-foreground truncate">{t("chatbot.title")}</h1>
                  {farmerDistrict && (
                    <Badge variant="secondary" className="text-[11px] font-medium gap-1 hidden sm:inline-flex">
                      <MapPin className="w-3 h-3 text-primary" />
                      {farmerDistrict}{farmerCrops[0] ? ` · ${farmerCrops[0]}` : ""}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  {t("chatbot.onlineReady")}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                className="h-9 text-xs gap-1.5"
                onClick={handleNewChat}
                title={language === "mr" ? "नवीन संभाषण सुरू करा" : language === "hi" ? "नई चैट शुरू करें" : "Start new conversation"}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {language === "mr" ? "नवीन चॅट" : language === "hi" ? "नई चैट" : "New Chat"}
                </span>
              </Button>
              <Select value={language} onValueChange={(val) => setLanguage(val as Language)}>
                <SelectTrigger className="w-28 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mr">मराठी</SelectItem>
                  <SelectItem value="hi">हिंदी</SelectItem>
                  <SelectItem value="en">English</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Messages Area */}
        <ScrollArea className="flex-1 p-4">
          <div className="max-w-4xl mx-auto space-y-6 pb-2">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex gap-3",
                  message.role === "user" ? "justify-end" : "justify-start"
                )}
              >
                {message.role === "assistant" && (
                  <Avatar className="w-8 h-8 flex-shrink-0">
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      <Leaf className="w-4 h-4" />
                    </AvatarFallback>
                  </Avatar>
                )}
                <div
                  className={cn(
                    "max-w-[85%] sm:max-w-[75%]",
                    message.role === "user" ? "order-first" : ""
                  )}
                >
                  <div
                    className={cn(
                      "rounded-2xl px-4 py-3",
                      message.role === "user"
                        ? "bg-primary text-primary-foreground rounded-br-sm"
                        : "bg-muted rounded-bl-sm"
                    )}
                  >
                    {message.imageUrl && (
                      <img
                        src={message.imageUrl}
                        alt="Uploaded crop photo"
                        className="mb-2 max-h-48 w-auto rounded-lg border border-white/20 object-cover"
                      />
                    )}
                    {message.imageDiagnosis && (
                      <div className="mb-2 flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="bg-background/80 text-foreground text-[11px]">
                          {message.imageDiagnosis.crop} · {message.imageDiagnosis.disease_name} ({message.imageDiagnosis.confidence}%)
                        </Badge>
                      </div>
                    )}
                    <FormattedChatMessage content={message.content} isUser={message.role === "user"} />
                  </div>
                  {message.sources && message.sources.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-border/40 text-xs text-muted-foreground">
                      <p className="font-semibold flex items-center gap-1 text-primary">
                        <Leaf className="w-3 h-3" /> {t("chatbot.officialCitations")}
                      </p>
                      {message.sources.map((s, idx) => (
                        <div key={idx} className="mt-1 flex items-center gap-1">
                          <span>• {s.title} {s.section ? `(${s.section})` : ""}</span>
                          {s.url && (
                            <a href={s.url} target="_blank" rel="noreferrer" className="text-primary underline flex items-center">
                              <ExternalLink className="w-3 h-3 ml-0.5 inline" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {message.role === "assistant" && (
                    <div className="flex items-center gap-2 mt-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className={cn("h-7 w-7", speakingMessageId === message.id && "text-primary animate-pulse")}
                        onClick={() => toggleSpeech(message.id, message.content)}
                        title={speakingMessageId === message.id ? t("chatbot.stopAudio") : t("chatbot.listenAudio")}
                      >
                        {speakingMessageId === message.id ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => handleCopy(message.id, message.content)}
                        title={copiedId === message.id ? t("chatbot.copied") : t("chatbot.copy")}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                      {copiedId === message.id && (
                        <span className="text-[11px] text-primary">{t("chatbot.copied")}</span>
                      )}
                    </div>
                  )}
                </div>
                {message.role === "user" && (
                  <Avatar className="w-8 h-8 flex-shrink-0">
                    <AvatarFallback className="bg-secondary">
                      <User className="w-4 h-4" />
                    </AvatarFallback>
                  </Avatar>
                )}
              </div>
            ))}

            {/* Typing Indicator */}
            {isTyping && (
              <div className="flex gap-3">
                <Avatar className="w-8 h-8">
                  <AvatarFallback className="bg-primary text-primary-foreground">
                    <Leaf className="w-4 h-4" />
                  </AvatarFallback>
                </Avatar>
                <div className="bg-muted rounded-2xl rounded-bl-sm px-4 py-3">
                  <div className="flex items-center gap-1">
                    <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              </div>
            )}

            {/* Suggested Questions */}
            {messages.length <= 2 && (
              <div className="pt-4">
                <p className="text-sm text-muted-foreground mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" />
                  {t("chatbot.suggestedTitle")}
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {suggestedQuestions.map((q, index) => (
                    <Card
                      key={index}
                      className="cursor-pointer hover:bg-muted/50 hover:border-primary/20 transition-all"
                      onClick={() => setInput(q.text)}
                    >
                      <CardContent className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm text-foreground">{q.text}</p>
                          <Badge variant="secondary" className="text-[10px] flex-shrink-0">
                            {q.category}
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Selected Image Preview */}
        {selectedImage && (
          <div className="px-4 py-2 border-t border-border bg-muted/50">
            <div className="max-w-4xl mx-auto flex items-center gap-3">
              <div className="relative">
                <img
                  src={selectedImage}
                  alt="Selected"
                  className="h-16 w-16 object-cover rounded-lg"
                />
                <button
                  onClick={() => {
                    setSelectedImage(null)
                    setSelectedFile(null)
                    if (fileInputRef.current) fileInputRef.current.value = ""
                  }}
                  className="absolute -top-2 -right-2 w-5 h-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <p className="text-sm text-muted-foreground">{t("chatbot.imageReady")}</p>
            </div>
          </div>
        )}

        {/* Input Area */}
        <div className="p-4 border-t border-border bg-background/95 backdrop-blur-sm">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-end gap-2">
              <div className="flex-1 relative">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
                  placeholder={t("chatbot.askPlaceholder")}
                  className="pr-24 py-6 text-base rounded-xl"
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageUpload}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => fileInputRef.current?.click()}
                    title={language === "mr" ? "पानाचा फोटो अपलोड करा" : language === "hi" ? "पत्ती की फोटो अपलोड करें" : "Upload leaf photo"}
                  >
                    <ImagePlus className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "h-8 w-8",
                      isRecording && "bg-red-100 text-red-500"
                    )}
                    onClick={toggleRecording}
                  >
                    {isRecording ? <MicOff className="w-4 h-4 text-red-600 animate-pulse" /> : <Mic className="w-4 h-4" />}
                  </Button>
                </div>
              </div>
              <Button
                onClick={handleSend}
                disabled={(!input.trim() && !selectedFile) || isTyping}
                className="h-12 px-6 rounded-xl bg-primary hover:bg-primary/90"
              >
                <Send className="w-5 h-5" />
              </Button>
            </div>
            <p className="text-xs text-center text-muted-foreground mt-3">
              {t("chatbot.disclaimer")}
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}

