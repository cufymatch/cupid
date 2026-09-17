import type { Metadata, Viewport } from "next";
import "./globals.css";
import "@fontsource-variable/fredoka";
import { Toaster } from "react-hot-toast";
import PushInitializer from "@/components/PushInitializer";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#E36A34",
};

export const metadata: Metadata = {
  title: "Cupid — Find Your Person",
  description: "India's most premium dating experience. Find meaningful connections, go on real dates.",
  keywords: "dating, india, premium dating, find love, relationships, Cupid",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Cupid",
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    title: "Cupid — Find Your Person",
    description: "India's most premium dating experience.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700;800&family=Inter:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <PushInitializer />
        {children}
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: '#1a0a1e',
              color: '#fff',
              border: '1px solid rgba(233,30,99,0.3)',
              borderRadius: '12px',
              fontFamily: 'Inter, sans-serif',
              fontSize: '14px',
            },
            success: {
              iconTheme: { primary: '#e91e63', secondary: '#fff' },
            },
          }}
        />
      </body>
    </html>
  );
}
