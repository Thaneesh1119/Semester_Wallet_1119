import type { Metadata, Viewport } from "next";
import { Anton, Bebas_Neue, DM_Sans, Playfair_Display } from "next/font/google";
import { Toaster } from "sonner";
import { AppProvider } from "@/components/providers/AppProvider";
import { WebTransitionProvider } from "@/components/web/WebTransitionProvider";
import { PwaManager } from "@/components/pwa/PwaManager";
import "./globals.css";

const anton = Anton({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-anton",
  display: "swap",
});

const bebas = Bebas_Neue({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-bebas",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-playfair",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SEMESTER WALLET – Academic Intelligence",
  description:
    "Your Entire Degree. In One Wallet. Your semester ends. Your knowledge stays.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icons/icon-192.svg",
    apple: "/icons/icon-192.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#790B13",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${anton.variable} ${bebas.variable} ${playfair.variable} ${dmSans.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans bg-background text-foreground">
        <AppProvider>
          <WebTransitionProvider>
            {children}
            <PwaManager />
            <Toaster
              position="top-right"
              toastOptions={{
                style: {
                  background: "#38050A",
                  color: "#FFF0DC",
                  border: "1px solid rgba(232, 213, 183, 0.25)",
                  fontFamily: "var(--font-dm-sans)",
                },
              }}
            />
          </WebTransitionProvider>
        </AppProvider>
      </body>
    </html>
  );
}
