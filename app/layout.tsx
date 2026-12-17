import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import FlowBackground from "@/components/FlowBackground";
import SoundManager from "@/components/SoundManager";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "Qulaa Live",
  description: "Play Rocket Crash on Qulaa Live.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1a0d38",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={poppins.variable}>
      <body className="min-h-screen font-sans text-white antialiased">
        <FlowBackground />
        <SoundManager />
        {children}
      </body>
    </html>
  );
}
