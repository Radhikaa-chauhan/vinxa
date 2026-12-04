import type { Metadata } from "next";
import { QueryProvider } from "@/components/providers/QueryProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "VINXA — AI Meeting Intelligence & Memory Layer",
  description:
    "Capture conversations with consent, transcribe live with speaker diarization, extract decisions and action items, and search meeting memory.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full antialiased dark">
      <body className="min-h-full bg-zinc-950 text-zinc-100 font-sans">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
