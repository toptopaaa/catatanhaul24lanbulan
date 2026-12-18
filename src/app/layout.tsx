import "./globals.css";
import { Amiri, Inter, Lora } from "next/font/google";

const lora = Lora({ subsets: ["latin"], variable: "--font-lora" });
const amiri = Amiri({ subsets: ["arabic"], weight: ["400", "700"], variable: "--font-amiri" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata = {
  title: "Catatan Haul 24 | Dawuh dan maqolah Al-Mubarok Lanbulan",
  description: "Catat sebelum lupa, bagikan biar berkah.",
};

const initTheme = `try{var t=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning className={`${lora.variable} ${amiri.variable} ${inter.variable}`}>
      <head><script dangerouslySetInnerHTML={{ __html: initTheme }} /></head>
      <body>{children}</body>
    </html>
  );
}
