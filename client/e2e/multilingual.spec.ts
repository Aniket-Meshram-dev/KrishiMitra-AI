import { test, expect } from "@playwright/test"
import * as fs from "fs"
import * as path from "path"

const SCREENSHOT_DIR = path.resolve(process.cwd(), "..", "docs", "screenshots")

test.beforeAll(() => {
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true })
  }
})

const PAGES = [
  { name: "landing", path: "/" },
  { name: "login", path: "/login" },
  { name: "register", path: "/register" },
  { name: "dashboard", path: "/dashboard", auth: "farmer" },
  { name: "chatbot", path: "/dashboard/chatbot", auth: "farmer" },
  { name: "disease_detection", path: "/dashboard/disease-detection", auth: "farmer" },
  { name: "crop_advisory", path: "/dashboard/crop-recommendation", auth: "farmer" },
  { name: "soil_health", path: "/dashboard/soil-health", auth: "farmer" },
  { name: "weather", path: "/dashboard/weather", auth: "farmer" },
  { name: "mandi", path: "/dashboard/mandi", auth: "farmer" },
  { name: "schemes", path: "/dashboard/schemes", auth: "farmer" },
  { name: "expert_consult", path: "/dashboard/expert-consult", auth: "farmer" },
  { name: "admin", path: "/admin", auth: "admin" },
  { name: "offline", path: "/offline.html" },
]

const LANGUAGES = ["mr", "hi", "en"] as const

for (const lang of LANGUAGES) {
  test.describe(`Language Suite: ${lang.toUpperCase()}`, () => {
    for (const pageItem of PAGES) {
      test(`${pageItem.name} page in ${lang}`, async ({ page }, testInfo) => {
        // Pre-configure localStorage before navigation to prevent flashes and authenticate
        await page.addInitScript(
          ({ selectedLang, authRole }) => {
            localStorage.setItem("krishimitra_lang", selectedLang)
            if (authRole === "farmer") {
              localStorage.setItem("krishimitra_token", "mock_farmer_token_123")
              localStorage.setItem(
                "krishimitra_user",
                JSON.stringify({
                  id: 1,
                  name: "Aniket Meshram",
                  phone: "7028143749",
                  role: "farmer",
                  district: "Nashik",
                  taluka: "Niphad",
                  crops: ["Grape", "Tomato"],
                  preferred_language: selectedLang,
                })
              )
            } else if (authRole === "admin") {
              localStorage.setItem("krishimitra_token", "mock_admin_token_123")
              localStorage.setItem(
                "krishimitra_user",
                JSON.stringify({
                  id: 99,
                  name: "System Administrator",
                  phone: "9999999999",
                  role: "admin",
                  district: "Pune",
                  preferred_language: selectedLang,
                })
              )
            }
          },
          { selectedLang: lang, authRole: pageItem.auth }
        )

        // Navigate to the target page
        await page.goto(pageItem.path, { waitUntil: "networkidle" })
        await page.waitForTimeout(500) // allow animations / font load

        // Verify html lang attribute matches selected language
        const htmlLang = await page.getAttribute("html", "lang")
        expect(htmlLang).toBe(lang)

        // Capture full body visible text
        const bodyText = (await page.innerText("body")) || ""

        // ASSERTION 1: Zero bilingual compound parenthetical labels anywhere
        // Matches e.g. "English (मराठी)" or "मराठी (English)"
        const bilingualEnglishWithDevanagari = /[A-Za-z]{3,}\s*\([\u0900-\u097F]+\)/g
        const bilingualDevanagariWithEnglish = /[\u0900-\u097F]{2,}\s*\([A-Za-z]{3,}\)/g

        expect(bodyText).not.toMatch(bilingualEnglishWithDevanagari)
        expect(bodyText).not.toMatch(bilingualDevanagariWithEnglish)

        // ASSERTION 2: If English is active, assert NO Devanagari characters on screen
        if (lang === "en") {
          // Devanagari Unicode block: \u0900-\u097F
          const devanagariMatches = bodyText.match(/[\u0900-\u097F]+/g) || []
          // Allow zero Devanagari characters in pure English mode
          expect(devanagariMatches).toEqual([])
        }

        // Take and store screenshot
        const isMobile = testInfo.project.name.includes("mobile")
        const vpName = isMobile ? "360px" : "desktop"
        const screenshotPath = path.join(
          SCREENSHOT_DIR,
          `${pageItem.name}_${lang}_${vpName}.png`
        )
        await page.screenshot({ path: screenshotPath, fullPage: true })
      })
    }
  })
}
