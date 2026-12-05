import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "EVENTORA — Discover Experiences. Create Memories.",
  description:
    "Find extraordinary events, connect with people, and experience unforgettable moments. Discover concerts, conferences, workshops and more across India.",
  keywords: [
    "events",
    "event booking",
    "concerts",
    "workshops",
    "conferences",
    "Eventora",
  ],
  authors: [{ name: "Eventora" }],
  icons: {
    icon: "/eventora-mark.svg",
  },
  openGraph: {
    title: "EVENTORA — Discover Experiences. Create Memories.",
    description:
      "Find extraordinary events, connect with people, and experience unforgettable moments.",
    siteName: "Eventora",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#FFF9F3",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..800;1,9..144,400..800&family=Inter:wght@400..700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased bg-background text-foreground">
        <Providers>{children}</Providers>
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
