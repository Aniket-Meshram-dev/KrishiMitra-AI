"use client"

import { useState, useRef, useEffect } from "react"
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
  ExternalLink 
} from "lucide-react"
import { cn } from "@/lib/utils"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { Language } from "@/lib/i18n"

interface SourceItem {
  title: string
  section?: string
  url?: string
}

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
  language?: string
  sources?: SourceItem[]
  refused?: boolean
}

const suggestedQuestionsByLang: Record<Language, Array<{ text: string; category: string }>> = {
  mr: [
    { text: "टोमॅटोवरील करपा रोगासाठी कोणती औषधे वापरावीत?", category: "रोग नियंत्रण" },
    { text: "द्राक्षांवर भुरी रोगाचे नियंत्रण कसे करावे?", category: "द्राक्ष बाग" },
    { text: "मका पिकावरील लष्करी अळी नियंत्रण कसे करावे?", category: "मका" },
    { text: "डाळिंबावरील तेल्या रोगाची लक्षणे व उपाय?", category: "डाळिंब" }
  ],
  hi: [
    { text: "टमाटर के अगेती झुलसा रोग के लिए कौन सी दवा उपयोगी है?", category: "रोग नियंत्रण" },
    { text: "अंगूर में चूर्णिल आसिता (पाउडरी मिल्ड्यू) की रोकथाम कैसे करें?", category: "अंगूर" },
    { text: "मक्का में फॉल आर्मीवर्म (सैनिक कीट) का नियंत्रण कैसे करें?", category: "मक्का" },
    { text: "अनार के तेली रोग के लक्षण और उपचार क्या हैं?", category: "अनार" }
  ],
  en: [
    { text: "What is the recommended treatment for Tomato Early Blight?", category: "Disease" },
    { text: "How to control Powdery Mildew in grapes effectively?", category: "Vineyard" },
    { text: "Management practices for Fall Armyworm in maize?", category: "Maize" },
    { text: "What are the preventive measures for Pomegranate Bacterial Blight?", category: "Pomegranate" }
  ]
}

export default function ChatbotPage() {
  const { language, setLanguage, t } = useLanguage()
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [isRecording, setIsRecording] = useState(false)
  const [isTyping, setIsTyping] = useState(false)
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Initialize welcome message when language changes or first load
  useEffect(() => {
    setMessages([
      {
        id: "welcome-1",
        role: "assistant",
        content: t("chatbot.welcomeMessage"),
        timestamp: new Date()
      }
    ])
  }, [language])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isTyping])

  // Voice Speech-to-Text (STT)
  const toggleRecording = () => {
    if (typeof window === "undefined") return
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) {
      alert(t("chatbot.sttUnavailable"))
      return
    }

    if (isRecording) {
      setIsRecording(false)
      return
    }

    try {
      const recognition = new SpeechRecognition()
      recognition.lang = language === "mr" ? "mr-IN" : (language === "hi" ? "hi-IN" : "en-IN")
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
      recognition.start()
    } catch (e) {
      setIsRecording(false)
    }
  }

  // Voice Text-to-Speech (TTS)
  const toggleSpeech = (id: string, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return
    if (speakingMessageId === id) {
      window.speechSynthesis.cancel()
      setSpeakingMessageId(null)
      return
    }
    window.speechSynthesis.cancel()

    const targetLocale = language === "mr" ? "mr-IN" : (language === "hi" ? "hi-IN" : "en-IN")
    const voices = window.speechSynthesis.getVoices()
    
    // Check if matching voice exists in browser
    if (voices.length > 0) {
      const hasVoice = voices.some(v => v.lang === targetLocale || v.lang.startsWith(language))
      if (!hasVoice && language !== "en") {
        alert(t("chatbot.voiceUnavailable"))
        return
      }
    }

    const cleanText = text.replace(/[*#•_-]/g, "")
    const utterance = new SpeechSynthesisUtterance(cleanText)
    utterance.lang = targetLocale
    utterance.onend = () => setSpeakingMessageId(null)
    utterance.onerror = () => setSpeakingMessageId(null)
    setSpeakingMessageId(id)
    window.speechSynthesis.speak(utterance)
  }

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const handleSend = async () => {
    if (!input.trim() && !selectedImage) return

    const userText = input.trim()
    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: userText || "Uploaded photo for analysis",
      timestamp: new Date(),
      language: language
    }

    setMessages(prev => [...prev, userMessage])
    setInput("")
    setSelectedImage(null)
    setIsTyping(true)

    try {
      const res = await apiClient.sendChatMessage(userText, language)
      const aiResponse: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: res.reply || t("common.noData"),
        timestamp: new Date(),
        sources: res.sources || [],
        refused: res.refused || false
      }
      setMessages(prev => [...prev, aiResponse])
    } catch (err: any) {
      const errorResponse: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: `⚠️ ${t("chatbot.serverError")}`,
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorResponse])
    } finally {
      setIsTyping(false)
    }
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        setSelectedImage(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const suggestedQuestions = suggestedQuestionsByLang[language] || suggestedQuestionsByLang.mr

  return (
    <DashboardLayout>
      <div className="h-[calc(100vh-4rem)] lg:h-screen flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-border bg-background/95 backdrop-blur-sm">
          <div className="flex items-center justify-between max-w-4xl mx-auto">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Bot className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h1 className="font-semibold text-foreground">{t("chatbot.title")}</h1>
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  {t("chatbot.onlineReady")}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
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
        <ScrollArea ref={scrollRef} className="flex-1 p-4">
          <div className="max-w-4xl mx-auto space-y-6">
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
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">{message.content}</p>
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
                  onClick={() => setSelectedImage(null)}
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
                disabled={!input.trim() && !selectedImage}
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
