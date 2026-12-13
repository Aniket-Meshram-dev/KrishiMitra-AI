import { MetadataRoute } from 'next'

export const dynamic = 'force-static'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'KrishiMitra AI - Smart Farming Assistant',
    short_name: 'KrishiMitra',
    description:
      'AI-Powered Agricultural Advisory, Crop Disease Diagnosis, Soil Health OCR, Weather Spray Windows & Live APMC Mandi Rates for Maharashtra Farmers',
    start_url: '/',
    scope: '/',
    dir: 'ltr',
    lang: 'en',
    display: 'standalone',
    display_override: ['window-controls-overlay', 'standalone', 'minimal-ui'],
    orientation: 'portrait-primary',
    background_color: '#ffffff',
    theme_color: '#15803d',
    prefer_related_applications: false,
    categories: ['agriculture', 'productivity', 'utilities', 'education'],
    launch_handler: {
      client_mode: ['navigate-existing', 'auto'],
    },
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Scan Crop Disease',
        short_name: 'Disease Scan',
        description: 'Detect plant leaf diseases using ConvNeXt-Tiny AI',
        url: '/dashboard/disease-detection',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Ask KrishiMitra AI',
        short_name: 'AI Assistant',
        description: 'Ask farming questions in English, Hindi, or Marathi',
        url: '/dashboard/chatbot',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Live Mandi Prices',
        short_name: 'Mandi Rates',
        description: 'Check live Maharashtra APMC crop rates and trends',
        url: '/dashboard/mandi',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
    screenshots: [
      {
        src: '/screenshots/farmer-dashboard.png',
        sizes: '1440x945',
        type: 'image/png',
        form_factor: 'wide',
        label: 'Farmer Command Dashboard - Live Weather, Spray Window & Crop Advisories',
      },
      {
        src: '/screenshots/farmer-disease-scanner.png',
        sizes: '1440x825',
        type: 'image/png',
        form_factor: 'wide',
        label: 'AI Leaf Disease Scanner - 142-Class ConvNeXt Diagnosis & Treatment Plan',
      },
      {
        src: '/screenshots/farmer-ai-chatbot.png',
        sizes: '1440x900',
        type: 'image/png',
        form_factor: 'wide',
        label: 'KrishiMitra AI Assistant - Trilingual Agronomist Chat & Voice Guidance',
      },
      {
        src: '/screenshots/farmer-mandi-prices.png',
        sizes: '1440x865',
        type: 'image/png',
        form_factor: 'wide',
        label: 'Live APMC Mandi Prices - Real-Time Maharashtra Market Rates & Trends',
      },
      {
        src: '/screenshots/officer-desk.png',
        sizes: '1440x1020',
        type: 'image/png',
        form_factor: 'wide',
        label: 'Extension Officer Desk - Farmer Consultations & District Disease Alerts',
      },
    ],
  }
}
