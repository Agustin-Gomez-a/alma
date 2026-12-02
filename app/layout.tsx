import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import { CartProvider } from "@/components/cart-context";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-montserrat",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ALMA — Objetos de Vidrio | Piezas de Vitrofusión",
  description:
    "Objetos de vidrio con forma, color y personalidad. Porta sahumerios, ceniceros, luminarias y bandejas artesanales horneadas a 800°C.",
  icons: {
    icon: "/images/alma-symbol.png?v=3",
    shortcut: "/images/alma-symbol.png?v=3",
    apple: "/images/alma-symbol.png?v=3",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-AR" className={montserrat.variable}>
      <body>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
