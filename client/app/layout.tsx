import type { Metadata, Viewport } from 'next'
import { Inter, Geist_Mono, Noto_Sans_Devanagari } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import { LanguageProvider } from '@/lib/language-context'
import { PwaRegister } from '@/components/pwa-register'

const inter = Inter({ 
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoDevanagari = Noto_Sans_Devanagari({ 
  subsets: ["devanagari", "latin"],
  variable: "--font-devanagari",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const geistMono = Geist_Mono({ 
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: 'KrishiMitra AI - कृषी मित्र AI',
  description: 'AI-Powered Farming Assistant for Smarter Agriculture. Get crop disease detection, weather advisory, mandi prices, and expert farming advice.',
  keywords: ['farming', 'agriculture', 'AI', 'crop disease', 'weather', 'mandi prices', 'farmer advisory', 'शेती', 'कृषी'],
  authors: [{ name: 'KrishiMitra AI Team' }],
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/brand/krishimitra-logo.png',
        type: 'image/png',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  themeColor: '#2e7d32',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" translate="no" data-scroll-behavior="smooth" className="bg-background notranslate" suppressHydrationWarning>
      <head>
        <meta name="google" content="notranslate" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var l = localStorage.getItem('krishimitra_lang') || 'en';
                document.documentElement.lang = l;
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body className={`${inter.variable} ${notoDevanagari.variable} ${geistMono.variable} font-sans antialiased`} suppressHydrationWarning>
        <LanguageProvider>
          {children}
          <PwaRegister />
        </LanguageProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
