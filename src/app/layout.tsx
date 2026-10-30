import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono, Manrope } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "MKT CENTER VAULT",
    template: "%s · MKT CENTER VAULT",
  },
  description:
    "Cofre privado da MKT Center Marketing Digital para clientes, credenciais, projetos e pagamentos.",
  applicationName: "MKT CENTER VAULT",
  // Sistema privado: nunca deve ser indexado.
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
  // Aberto pela tela inicial do iPhone, roda em tela cheia como app.
  appleWebApp: { capable: true, title: "MKT Vault", statusBarStyle: "default" },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Usa a tela inteira (notch / barra de gestos); o layout respeita as safe areas.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F7FA" },
    { media: "(prefers-color-scheme: dark)", color: "#0A1220" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Nonce gerado por requisição em src/proxy.ts (CSP).
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${manrope.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <Providers nonce={nonce}>{children}</Providers>
      </body>
    </html>
  );
}
