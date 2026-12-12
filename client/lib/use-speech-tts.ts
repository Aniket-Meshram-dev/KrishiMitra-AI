"use client"

import { useState, useEffect, useCallback, useMemo, useRef } from "react"

export type AppLang = "mr" | "hi" | "en"

function scoreVoiceForLang(voice: SpeechSynthesisVoice, lang: AppLang): number {
  const vLang = (voice.lang || "").toLowerCase()
  const vName = (voice.name || "").toLowerCase()
  const isGoogle = vName.includes("google")
  const isGoogleHindi =
    isGoogle &&
    (vLang === "hi-in" || vLang.startsWith("hi") || vName.includes("हिन्दी") || vName.includes("hindi"))
  let score = 0

  if (lang === "mr") {
    if (isGoogle && (vLang === "mr-in" || vLang.startsWith("mr"))) score += 220
    else if (isGoogleHindi) score += 200
    else if (vLang === "mr-in" || vLang.startsWith("mr")) score += 140
    else if (vLang === "hi-in" || vLang.startsWith("hi")) score += 110
    else if (vLang.endsWith("-in")) score += 40
  } else if (lang === "hi") {
    if (isGoogleHindi) score += 220
    else if (vLang === "hi-in" || vLang.startsWith("hi")) score += 150
    else if (vLang === "mr-in" || vLang.startsWith("mr")) score += 80
    else if (vLang.endsWith("-in")) score += 40
  } else {
    if (isGoogle && vLang === "en-in") score += 210
    else if (isGoogle && vLang.startsWith("en")) score += 180
    else if (vLang === "en-in") score += 140
    else if (vLang.startsWith("en")) score += 100
  }

  if (vName.includes("natural") || vName.includes("neural") || isGoogle) {
    score += 20
  }
  return score
}

function normalizeTextForSpeech(rawText: string, lang: AppLang): string {
  const perWord = lang === "mr" ? " प्रति " : lang === "hi" ? " प्रति " : " per "
  const andWord = lang === "mr" ? " आणि " : lang === "hi" ? " और " : " and "
  const pctWord = lang === "mr" ? " टक्के" : lang === "hi" ? " प्रतिशत" : " percent"

  return rawText
    .replace(/[*#_`~>]/g, " ")
    .replace(/(\d+(?:\.\d+)?)\s*%/g, `$1${pctWord}`)
    .replace(/\s*\+\s*/g, andWord)
    .replace(/\s*\/\s*/g, perWord)
    .replace(/[:—]/g, ", ")
    .replace(/\s+/g, " ")
    .trim()
}

function splitSpeechChunks(rawText: string, lang: AppLang): string[] {
  const clean = normalizeTextForSpeech(rawText, lang)
  if (!clean) return []

  // Keep Devanagari chunks <= 95 chars (~850 URL bytes) so remote Google हिन्दी never drops long items
  const maxLen = lang === "en" ? 160 : 95
  const sentences = clean.split(/(?<=[.।?!,])\s+/)
  const chunks: string[] = []
  let buffer = ""

  for (const s of sentences) {
    if ((buffer + " " + s).trim().length <= maxLen) {
      buffer = (buffer + " " + s).trim()
    } else {
      if (buffer) chunks.push(buffer)
      if (s.length <= maxLen) {
        buffer = s
      } else {
        const words = s.split(" ")
        let part = ""
        for (const w of words) {
          if ((part + " " + w).trim().length <= maxLen) {
            part = (part + " " + w).trim()
          } else {
            if (part) chunks.push(part)
            part = w
          }
        }
        buffer = part
      }
    }
  }
  if (buffer) chunks.push(buffer)
  return chunks
}

export function useSpeechTts(lang: AppLang) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [selectedVoiceURI, setSelectedVoiceURIState] = useState<string>("")
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const activeRunIdRef = useRef<number>(0)
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null)
  const startTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const keepAliveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const isSupported = typeof window !== "undefined" && "speechSynthesis" in window

  const clearTimers = useCallback(() => {
    if (startTimerRef.current) {
      clearTimeout(startTimerRef.current)
      startTimerRef.current = null
    }
    if (keepAliveTimerRef.current) {
      clearInterval(keepAliveTimerRef.current)
      keepAliveTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!isSupported) return
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices() || []
      setVoices(list)
    }
    loadVoices()
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices)
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices)
      activeRunIdRef.current += 1
      clearTimers()
      activeUtteranceRef.current = null
      window.speechSynthesis.cancel()
    }
  }, [isSupported, clearTimers])

  const orderedVoices = useMemo(() => {
    return [...voices].sort((a, b) => {
      const diff = scoreVoiceForLang(b, lang) - scoreVoiceForLang(a, lang)
      if (diff !== 0) return diff
      return a.name.localeCompare(b.name)
    })
  }, [voices, lang])

  // Automatically pin top-ranked voice (e.g. Google हिन्दी hi-IN for Hindi/Marathi)
  useEffect(() => {
    if (orderedVoices.length === 0) return
    setSelectedVoiceURIState(orderedVoices[0].voiceURI)
  }, [orderedVoices, lang])

  const setSelectedVoiceURI = useCallback((uri: string) => {
    setSelectedVoiceURIState(uri)
  }, [])

  const stop = useCallback(() => {
    activeRunIdRef.current += 1
    clearTimers()
    activeUtteranceRef.current = null
    if (isSupported) {
      window.speechSynthesis.cancel()
    }
    setSpeakingId(null)
  }, [isSupported, clearTimers])

  const speak = useCallback(
    (id: string, text: string) => {
      if (!isSupported) return
      if (speakingId === id) {
        stop()
        return
      }
      activeRunIdRef.current += 1
      const runId = activeRunIdRef.current
      clearTimers()
      activeUtteranceRef.current = null
      window.speechSynthesis.cancel()

      const chunks = splitSpeechChunks(text, lang)
      if (chunks.length === 0) return

      const liveList = window.speechSynthesis.getVoices() || []
      const sortedLive = [...liveList].sort(
        (a, b) => scoreVoiceForLang(b, lang) - scoreVoiceForLang(a, lang)
      )
      const primaryVoice =
        sortedLive.find((v) => v.voiceURI === selectedVoiceURI) ||
        sortedLive[0] ||
        orderedVoices[0] ||
        null
      const localFallbackVoice =
        sortedLive.find(
          (v) =>
            v.localService &&
            (v.lang.toLowerCase().startsWith(lang) ||
              (lang === "mr" && v.lang.toLowerCase().startsWith("hi")))
        ) || null
      const fallbackLocale = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN"

      setSpeakingId(id)
      let idx = 0
      let usedFallbackOnCurrent = false

      keepAliveTimerRef.current = setInterval(() => {
        if (activeRunIdRef.current !== runId) return
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume()
        }
      }, 3500)

      const speakNext = () => {
        if (activeRunIdRef.current !== runId || idx >= chunks.length) {
          if (activeRunIdRef.current === runId) {
            clearTimers()
            activeUtteranceRef.current = null
            setSpeakingId(null)
          }
          return
        }
        const voiceToUse = usedFallbackOnCurrent && localFallbackVoice ? localFallbackVoice : primaryVoice
        const utt = new SpeechSynthesisUtterance(chunks[idx])
        if (voiceToUse) {
          utt.voice = voiceToUse
          utt.lang = voiceToUse.lang || fallbackLocale
        } else {
          utt.lang = fallbackLocale
        }
        utt.rate = 0.96
        utt.onend = () => {
          usedFallbackOnCurrent = false
          idx += 1
          speakNext()
        }
        utt.onerror = () => {
          if (activeRunIdRef.current !== runId) return
          if (!usedFallbackOnCurrent && localFallbackVoice && localFallbackVoice.voiceURI !== voiceToUse?.voiceURI) {
            usedFallbackOnCurrent = true
            speakNext()
            return
          }
          usedFallbackOnCurrent = false
          idx += 1
          speakNext()
        }
        activeUtteranceRef.current = utt
        window.speechSynthesis.speak(utt)
      }

      // Brief delay avoids Chrome's synchronous cancel()-before-speak() voice reset bug
      startTimerRef.current = setTimeout(() => {
        if (activeRunIdRef.current === runId) {
          speakNext()
        }
      }, 45)
    },
    [isSupported, speakingId, stop, clearTimers, orderedVoices, selectedVoiceURI, lang]
  )

  return {
    isSupported,
    voices: orderedVoices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    speakingId,
    speak,
    stop,
  }
}
