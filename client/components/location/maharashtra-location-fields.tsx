"use client"

import { useState, useEffect, useCallback } from "react"
import { apiClient } from "@/lib/api-client"
import { MAHARASHTRA_DISTRICTS_LIST } from "@/lib/maharashtra-districts"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Check, ChevronsUpDown, Loader2, MapPin } from "lucide-react"
import { cn } from "@/lib/utils"
import { Language } from "@/lib/i18n"

interface VillageOption {
  name: string
  lat?: number | null
  lon?: number | null
}

interface MaharashtraLocationFieldsProps {
  language: Language
  district: string
  taluka: string
  village: string
  onDistrictChange: (district: string) => void
  onTalukaChange: (taluka: string) => void
  onVillageChange: (village: string) => void
  districtLabel?: string
  talukaLabel?: string
  villageLabel?: string
}

export function MaharashtraLocationFields({
  language,
  district,
  taluka,
  village,
  onDistrictChange,
  onTalukaChange,
  onVillageChange,
  districtLabel,
  talukaLabel,
  villageLabel,
}: MaharashtraLocationFieldsProps) {
  const [districts, setDistricts] = useState<any[]>(MAHARASHTRA_DISTRICTS_LIST)
  const [talukas, setTalukas] = useState<string[]>([])
  const [villages, setVillages] = useState<VillageOption[]>([])
  const [talukasLoading, setTalukasLoading] = useState(false)
  const [villagesLoading, setVillagesLoading] = useState(false)

  const [distOpen, setDistOpen] = useState(false)
  const [talukaOpen, setTalukaOpen] = useState(false)
  const [villageOpen, setVillageOpen] = useState(false)
  const [talukaQuery, setTalukaQuery] = useState("")
  const [villageQuery, setVillageQuery] = useState("")

  useEffect(() => {
    apiClient
      .getDistricts()
      .then((res) => {
        if (res?.districts?.length) setDistricts(res.districts)
      })
      .catch(() => {})
  }, [])

  const loadTalukas = useCallback(async (distName: string) => {
    if (!distName) {
      setTalukas([])
      return
    }
    setTalukasLoading(true)
    try {
      const res = await apiClient.getTalukas(distName)
      setTalukas(Array.isArray(res?.talukas) ? res.talukas : [])
    } catch {
      setTalukas([])
    } finally {
      setTalukasLoading(false)
    }
  }, [])

  const loadVillages = useCallback(async (distName: string, talName: string) => {
    if (!distName || !talName) {
      setVillages([])
      return
    }
    setVillagesLoading(true)
    try {
      const res = await apiClient.getVillages(distName, talName)
      setVillages(Array.isArray(res?.villages) ? res.villages : [])
    } catch {
      setVillages([])
    } finally {
      setVillagesLoading(false)
    }
  }, [])

  useEffect(() => {
    if (district) loadTalukas(district)
    else setTalukas([])
  }, [district, loadTalukas])

  useEffect(() => {
    if (district && taluka) loadVillages(district, taluka)
    else setVillages([])
  }, [district, taluka, loadVillages])

  const districtOptions = districts.length > 0 ? districts : MAHARASHTRA_DISTRICTS_LIST

  const getDistrictDisplay = (dName: string) => {
    const found = districtOptions.find((d) => d.name === dName)
    if (found) return language === "mr" ? found.mr : language === "hi" ? found.hi : found.en
    return dName
  }

  const pickDistrict = (val: string) => {
    setDistOpen(false)
    setTalukaQuery("")
    setVillageQuery("")
    onDistrictChange(val)
    onTalukaChange("")
    onVillageChange("")
  }

  const pickTaluka = (val: string) => {
    setTalukaOpen(false)
    setTalukaQuery("")
    setVillageQuery("")
    onTalukaChange(val)
    onVillageChange("")
  }

  const pickVillage = (val: string) => {
    setVillageOpen(false)
    setVillageQuery("")
    onVillageChange(val)
  }

  const distPlaceholder =
    language === "mr"
      ? "जिल्हा निवडा (उदा. अमरावती, नाशिक)"
      : language === "hi"
      ? "ज़िला चुनें (उदा. अमरावती, नासिक)"
      : "Select District (e.g. Amravati, Nashik)"

  const talPlaceholder = !district
    ? language === "mr"
      ? "प्रथम जिल्हा निवडा"
      : language === "hi"
      ? "पहले ज़िला चुनें"
      : "Select District first"
    : talukasLoading
    ? language === "mr"
      ? "तालुके लोड होत आहेत..."
      : language === "hi"
      ? "तहसील लोड हो रही हैं..."
      : "Loading talukas..."
    : language === "mr"
    ? "तालुका निवडा (उदा. मोर्शी, निफाड)"
    : language === "hi"
    ? "तहसील चुनें (उदा. मोर्शी, निफाड़)"
    : "Select Taluka (e.g. Morshi, Niphad)"

  const vilPlaceholder = !taluka
    ? language === "mr"
      ? "प्रथम तालुका निवडा"
      : language === "hi"
      ? "पहले तहसील चुनें"
      : "Select Taluka first"
    : villagesLoading
    ? language === "mr"
      ? "गावे लोड होत आहेत..."
      : language === "hi"
      ? "गाँव लोड हो रहे हैं..."
      : "Loading villages..."
    : language === "mr"
    ? "गाव / शहर निवडा (उदा. हिवरखेड)"
    : language === "hi"
    ? "गाँव / शहर चुनें (उदा. हिवरखेड़)"
    : "Select Village / Town (e.g. Hiwarkhed)"

  return (
    <div className="space-y-4">
      {/* 1. District (All 36) */}
      <div className="space-y-2">
        <Label>
          <span>
            {districtLabel || (language === "mr" ? "जिल्हा" : language === "hi" ? "ज़िला" : "District")}
          </span>
        </Label>
        <Popover open={distOpen} onOpenChange={setDistOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              className={cn(
                "w-full justify-between font-normal h-10",
                !district && "text-muted-foreground"
              )}
            >
              <span className="flex items-center gap-2 truncate">
                <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="truncate">{district ? getDistrictDisplay(district) : distPlaceholder}</span>
              </span>
              <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50 flex-shrink-0" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
            <Command>
              <CommandInput
                placeholder={
                  language === "mr" ? "जिल्हा शोधा..." : language === "hi" ? "ज़िला खोजें..." : "Search district..."
                }
              />
              <CommandList>
                <CommandEmpty>
                  <span>
                    {language === "mr" ? "जिल्हा सापडला नाही." : language === "hi" ? "ज़िला नहीं मिला।" : "No district found."}
                  </span>
                </CommandEmpty>
                <CommandGroup>
                  {districtOptions.map((d: any) => {
                    const label = language === "mr" ? d.mr : language === "hi" ? d.hi : d.en
                    return (
                      <CommandItem
                        key={d.key}
                        value={`${d.en} ${d.mr} ${d.hi}`}
                        onSelect={() => pickDistrict(d.name)}
                      >
                        <Check className={cn("mr-2 h-4 w-4", district === d.name ? "opacity-100" : "opacity-0")} />
                        <span>{label}</span>
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      {/* 2. Taluka */}
      <div className="space-y-2">
        <Label>
          <span>
            {talukaLabel || (language === "mr" ? "तालुका" : language === "hi" ? "तहसील / तालुका" : "Taluka")}
          </span>
        </Label>
        <Popover open={talukaOpen} onOpenChange={setTalukaOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              disabled={!district || talukasLoading}
              className={cn(
                "w-full justify-between font-normal h-10",
                !taluka && "text-muted-foreground"
              )}
            >
              <span className="flex items-center gap-2 truncate">
                <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="truncate">{taluka || talPlaceholder}</span>
              </span>
              {talukasLoading ? (
                <Loader2 className="ml-2 h-4 w-4 animate-spin flex-shrink-0" />
              ) : (
                <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50 flex-shrink-0" />
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
            <Command>
              <CommandInput
                value={talukaQuery}
                onValueChange={setTalukaQuery}
                placeholder={
                  language === "mr" ? "तालुका शोधा..." : language === "hi" ? "तहसील खोजें..." : "Search taluka..."
                }
              />
              <CommandList>
                <CommandEmpty>
                  {talukaQuery.trim() ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start text-xs"
                      onClick={() => pickTaluka(talukaQuery.trim())}
                    >
                      <MapPin className="w-3.5 h-3.5 mr-1.5 text-primary" />
                      <span>Use &ldquo;{talukaQuery.trim()}&rdquo;</span>
                    </Button>
                  ) : (
                    <span>
                      {language === "mr" ? "तालुका सापडला नाही." : language === "hi" ? "तहसील नहीं मिली।" : "No taluka found."}
                    </span>
                  )}
                </CommandEmpty>
                <CommandGroup>
                  {talukas.map((tName) => (
                    <CommandItem key={tName} value={tName} onSelect={() => pickTaluka(tName)}>
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          taluka.toLowerCase() === tName.toLowerCase() ? "opacity-100" : "opacity-0"
                        )}
                      />
                      <span>{tName}</span>
                    </CommandItem>
                  ))}
                  {talukaQuery.trim() &&
                    !talukas.some((tName) => tName.toLowerCase() === talukaQuery.trim().toLowerCase()) && (
                      <CommandItem value={talukaQuery.trim()} onSelect={() => pickTaluka(talukaQuery.trim())}>
                        <MapPin className="mr-2 h-4 w-4 text-primary" />
                        <span>Use &ldquo;{talukaQuery.trim()}&rdquo;</span>
                      </CommandItem>
                    )}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      {/* 3. Village */}
      <div className="space-y-2">
        <Label>
          <span>
            {villageLabel || (language === "mr" ? "गाव / शहर" : language === "hi" ? "गाँव / शहर" : "Village / Town")}
          </span>
        </Label>
        <Popover open={villageOpen} onOpenChange={setVillageOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              disabled={!taluka || villagesLoading}
              className={cn(
                "w-full justify-between font-normal h-10",
                !village && "text-muted-foreground"
              )}
            >
              <span className="flex items-center gap-2 truncate">
                <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="truncate">{village || vilPlaceholder}</span>
              </span>
              {villagesLoading ? (
                <Loader2 className="ml-2 h-4 w-4 animate-spin flex-shrink-0" />
              ) : (
                <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50 flex-shrink-0" />
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
            <Command>
              <CommandInput
                value={villageQuery}
                onValueChange={setVillageQuery}
                placeholder={
                  language === "mr"
                    ? "गावाचे नाव शोधा किंवा टाइप करा..."
                    : language === "hi"
                    ? "गाँव खोजें या टाइप करें..."
                    : "Search or type village..."
                }
              />
              <CommandList>
                <CommandEmpty>
                  {villageQuery.trim() ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start text-xs"
                      onClick={() => pickVillage(villageQuery.trim())}
                    >
                      <MapPin className="w-3.5 h-3.5 mr-1.5 text-primary" />
                      <span>Use &ldquo;{villageQuery.trim()}&rdquo;</span>
                    </Button>
                  ) : (
                    <span>
                      {language === "mr" ? "गाव सापडले नाही." : language === "hi" ? "गाँव नहीं मिला।" : "No village found."}
                    </span>
                  )}
                </CommandEmpty>
                <CommandGroup>
                  {villages.map((v) => (
                    <CommandItem key={v.name} value={v.name} onSelect={() => pickVillage(v.name)}>
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          village.toLowerCase() === v.name.toLowerCase() ? "opacity-100" : "opacity-0"
                        )}
                      />
                      <span>{v.name}</span>
                    </CommandItem>
                  ))}
                  {villageQuery.trim() &&
                    !villages.some((v) => v.name.toLowerCase() === villageQuery.trim().toLowerCase()) && (
                      <CommandItem value={villageQuery.trim()} onSelect={() => pickVillage(villageQuery.trim())}>
                        <MapPin className="mr-2 h-4 w-4 text-primary" />
                        <span>Use &ldquo;{villageQuery.trim()}&rdquo;</span>
                      </CommandItem>
                    )}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  )
}
