import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Noto_Sans_Gujarati, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";
import { getRequestLocale } from "@/lib/auth/session";
import { I18nProvider } from "@/components/providers/I18nProvider";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { NativeAppBridge } from "@/components/providers/NativeAppBridge";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const gujarati = Noto_Sans_Gujarati({
  subsets: ["gujarati"],
  variable: "--font-gujarati",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-devanagari",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Shree Vidhya Coaching Classes (SVC)",
    template: "%s • SVC",
  },
  description:
    "Learn • Grow • Excel — Official coaching institute management platform for Shree Vidhya Coaching Classes.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#0B1B5B",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialLocale = await getRequestLocale();

  return (
    <html
      lang={initialLocale}
      className={`${jakarta.variable} ${gujarati.variable} ${devanagari.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-[#F8FAFC] text-[#0F172A] antialiased">
        <I18nProvider initialLocale={initialLocale}>
          <ToastProvider>
            <NativeAppBridge />
            {children}
          </ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
