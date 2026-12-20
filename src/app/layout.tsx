import type { Metadata, Viewport } from "next";
import "./globals.css";
import "@fontsource-variable/fredoka";
import { Toaster } from "react-hot-toast";
import PushInitializer from "@/components/PushInitializer";
import MaintenanceWrapper from "@/components/MaintenanceWrapper";
import CookieBanner from "@/components/CookieBanner";
import InstallPwaBanner from "@/components/InstallPwaBanner";
import PersistentNavShell from "@/components/PersistentNavShell";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#E36833",
};

export const metadata: Metadata = {
  title: "Cupid — Find Your Person",
  description: "India's most premium dating experience. Find meaningful connections, go on real dates.",
  keywords: "dating, india, premium dating, find love, relationships, Cupid",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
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
    <html lang="en" style={{ backgroundColor: '#FCFBF7', colorScheme: 'light' }}>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover, interactive-widget=resizes-content" />
        <meta name="color-scheme" content="light" />
        <meta name="theme-color" content="#E36833" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="mobile-web-app-capable" content="yes" />
        <style>{`html, body { background-color: #FCFBF7; color-scheme: light; }`}</style>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="preload" as="image" href="/signup.webp" type="image/webp" fetchPriority="high" />
        <link
          rel="preload"
          as="style"
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;0,9..144,800;1,9..144,600&family=Nunito:wght@800;900&family=Outfit:wght@500;600;700;800;900&family=Playfair+Display:ital,wght@0,400;0,600;0,700;0,800;0,900;1,400;1,600&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800;900&family=Inter:wght@300;400;500;600;700&display=swap"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;0,9..144,800;1,9..144,600&family=Nunito:wght@800;900&family=Outfit:wght@500;600;700;800;900&family=Playfair+Display:ital,wght@0,400;0,600;0,700;0,800;0,900;1,400;1,600&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800;900&family=Inter:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body style={{ backgroundColor: '#FCFBF7' }}>
        <MaintenanceWrapper>
          <PushInitializer />
          {children}
          <PersistentNavShell />
        </MaintenanceWrapper>
        <CookieBanner />
        <InstallPwaBanner />
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: '#FFFFFF',
              color: '#181716',
              border: '1px solid rgba(0, 0, 0, 0.04)',
              borderRadius: '20px',
              fontFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
              fontSize: '14px',
              fontWeight: 600,
              padding: '12px 18px',
              boxShadow: '0 18px 44px -8px rgba(0, 0, 0, 0.12), 0 4px 14px -2px rgba(0, 0, 0, 0.04)',
            },
            success: {
              iconTheme: { primary: '#FF5A36', secondary: '#FFFFFF' },
            },
            error: {
              iconTheme: { primary: '#EF4444', secondary: '#FFFFFF' },
            },
          }}
        />
      </body>
    </html>
  );
}
