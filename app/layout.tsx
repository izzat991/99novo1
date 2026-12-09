import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'contain',
  themeColor: '#FFE323',
}

export const metadata: Metadata = {
  title: '99 Motorista e Entregador',
  description: 'App para motoristas e entregadores 99',
  generator: 'v0.app',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: '99 Motorista',
  },
  icons: {
    icon: [
      {
        url: '/images/logo-99.webp',
        sizes: '192x192',
        type: 'image/webp',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-icon.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="99 Motorista" />
      </head>
      <body className="font-sans antialiased bg-[#f5f0e8]">
        <div id="app-container">
          {children}
        </div>
        <Analytics />
      </body>
    </html>
  )
}
