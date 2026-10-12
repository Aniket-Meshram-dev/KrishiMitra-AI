# KrishiMitra AI — Frontend Client (/client)
## AI-Based Farmer Query Support & Advisory System (Maharashtra Edition)
**Next.js 16 (App Router) • React 19 • Tailwind CSS • Lucide Icons • Web Speech API**

---

## 1. Overview
The `/client` directory contains the modern, responsive web application for KrishiMitra AI. It features voice interaction, high-contrast accessible UI elements, and deep localization tailored for Maharashtra farmers and agricultural extension officers.

### Features
* **AI Chatbot (RAG Grounded):** Text & Voice (Web Speech API STT/TTS) conversational assistant in Marathi (मराठी), Hindi (हिंदी), and English.
* **Crop Disease Scanner:** Upload leaf photos for Tomato, Potato, Grape, and Maize. Strict 90% confidence thresholding flags low-certainty scans and offers direct escalation to Krishi officers.
* **Crop Recommendation:** 12 Maharashtra-adapted crops with 99.6% Random Forest model predictions and preset profiles (Nashik Vineyard, Western MH Black Soil, Marathwada Cotton).
* **Soil Health Card OCR:** Analyzes photographed soil cards, extracts N, P, K, pH, and organic carbon, and outputs soil amendment guidelines.
* **Weather & Mandi Advisory:** Live 7-day spray advisories and APMC modal prices for Nashik, Pune, Kolhapur, Sangli, Solapur, and Nagpur.
* **Govt Schemes Portal:** Searchable directory for Namo Shetkari Mahasanman Nidhi, ₹1 PMFBY Crop Insurance, Magel Tyala Shet Tale, and PoCRA.
* **Expert Consultation Desk:** Farmer ticket escalation and Agricultural Extension Officer prescription manager.

---

## 2. Directory Structure
```
client/
├── app/
│   ├── (auth)/login & register/  # Authentication screens
│   ├── dashboard/
│   │   ├── chatbot/              # Multilingual RAG Chat with Voice
│   │   ├── crop-recommendation/  # Soil & climate crop match
│   │   ├── disease-detection/    # Leaf disease scanner (90% threshold)
│   │   ├── expert-consult/       # Officer consultation desk
│   │   ├── schemes/              # Maharashtra & Central schemes
│   │   ├── soil-health/          # Soil Health Card OCR scanner
│   │   ├── weather/              # District spray advisory & APMC mandi rates
│   │   └── page.tsx              # Farmer overview dashboard
│   ├── admin/                    # Officer & admin monitoring desk
│   └── page.tsx                  # Public landing page
├── components/
│   ├── dashboard/                # Layout and dashboard widgets
│   ├── landing/                  # Landing page sections
│   └── ui/                       # Radix UI / shadcn accessible primitives
├── lib/
│   ├── api-client.ts             # Fetch bridge connecting to FastAPI backend
│   └── i18n.ts                   # Marathi, Hindi, and English dictionaries
├── package.json
├── .env.example
├── .env.local
└── README.md
```

---

## 3. Quickstart & Run Instructions

### Prerequisites
* Node.js v18+ (Tested on Node v25.9.0, npm 11.12.1)

### Setup Steps
```bash
# 1. Navigate to /client
cd client

# 2. Install dependencies (if not already installed)
npm install

# 3. Environment configuration
# Ensure NEXT_PUBLIC_API_URL points to the backend
cp .env.example .env.local

# 4. Start Next.js development server
npm run dev
```

The web application will be accessible at:
* **Frontend URL:** `http://localhost:3000`

---

## 4. Production Build Verification
To compile and test the optimized production build:
```bash
npm run build
npm run start
```
