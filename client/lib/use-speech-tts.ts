"use client"

import { useState, useEffect, useCallback, useMemo, useRef } from "react"

export type AppLang = "mr" | "hi" | "en"

function scoreVoiceForLang(voice: SpeechSynthesisVoice, lang: AppLang): number {
  const vLang = (voice.lang || "").toLowerCase()
  const vName = (voice.name || "").toLowerCase()
  const isGoogle = vName.includes("google")
  const isGoogleHindi = isGoogle && (vLang === "hi-in" || vLang.startsWith("hi") || vName.includes("हिन्दी") || vName.includes("hindi"))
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

function splitSpeechChunks(rawText: string): string[] {
  const clean = rawText
    .replace(/[*#_`~>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  if (!clean) return []

  const sentences = clean.split(/(?<=[.।?!])\s+/)
  const chunks: string[] = []
  let buffer = ""

  for (const s of sentences) {
    if ((buffer + " " + s).trim().length <= 170) {
      buffer = (buffer + " " + s).trim()
    } else {
      if (buffer) chunks.push(buffer)
      if (s.length <= 170) {
        buffer = s
      } else {
        // Hard-wrap overly long phrases by words cleanly for Chrome SpeechSynthesis
        const words = s.split(" ")
        let part = ""
        for (const w of words) {
          if ((part + " " + w).trim().length <= 170) {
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

  const isSupported = typeof window !== "undefined" && "speechSynthesis" in window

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
      window.speechSynthesis.cancel()
    }
  }, [isSupported])

  const orderedVoices = useMemo(() => {
    return [...voices].sort((a, b) => {
      const diff = scoreVoiceForLang(b, lang) - scoreVoiceForLang(a, lang)
      if (diff !== 0) return diff
      return a.name.localeCompare(b.name)
    })
  }, [voices, lang])

  // Automatically pin the top-ranked regional voice (e.g. Google हिन्दी hi-IN for Hindi/Marathi)
  useEffect(() => {
    if (orderedVoices.length === 0) return
    setSelectedVoiceURIState(orderedVoices[0].voiceURI)
  }, [orderedVoices, lang])

  const setSelectedVoiceURI = useCallback(
    (uri: string) => {
      setSelectedVoiceURIState(uri)
      try {
        localStorage.setItem(`krishimitra_tts_voice_${lang}`, uri)
      } catch {}
    },
    [lang]
  )

  const stop = useCallback(() => {
    activeRunIdRef.current += 1
    if (isSupported) {
      window.speechSynthesis.cancel()
    }
    setSpeakingId(null)
  }, [isSupported])

  const speak = useCallback(
    (id: string, text: string) => {
      if (!isSupported) return
      if (speakingId === id) {
        stop()
        return
      }
      activeRunIdRef.current += 1
      const runId = activeRunIdRef.current
      window.speechSynthesis.cancel()

      const chunks = splitSpeechChunks(text)
      if (chunks.length === 0) return

      const chosenVoice =
        orderedVoices.find((v) => v.voiceURI === selectedVoiceURI) || orderedVoices[0] || null
      const fallbackLocale = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN"

      setSpeakingId(id)
      let idx = 0

      const speakNext = () => {
        if (activeRunIdRef.current !== runId || idx >= chunks.length) {
          if (activeRunIdRef.current === runId) {
            setSpeakingId(null)
          }
          return
        }
        const utt = new SpeechSynthesisUtterance(chunks[idx])
        if (chosenVoice) {
          utt.voice = chosenVoice
          utt.lang = chosenVoice.lang || fallbackLocale
        } else {
          utt.lang = fallbackLocale
        }
        utt.rate = 0.96
        utt.onend = () => {
          idx += 1
          speakNext()
        }
        utt.onerror = () => {
          if (activeRunIdRef.current === runId) {
            setSpeakingId(null)
          }
        }
        window.speechSynthesis.speak(utt)
      }

      speakNext()
    },
    [isSupported, speakingId, stop, orderedVoices, selectedVoiceURI, lang]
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
