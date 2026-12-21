import { Inter_Tight, Gochi_Hand } from "next/font/google"
import "./globals.css"

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  weight: ["400", "600", "700"],
})

const gochi = Gochi_Hand({
  subsets: ["latin"],
  variable: "--font-gochi",
  weight: "400",
})

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${interTight.variable} ${gochi.variable}`}>
      <body>{children}</body>
    </html>
  )
}