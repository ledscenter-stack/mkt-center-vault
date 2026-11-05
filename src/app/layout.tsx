import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { Geist, Geist_Mono, Manrope } from "next/font/google";
import { Providers } from "@/components/providers";
import { A11Y_COOKIE, a11yAttributes, parseA11y } from "@/lib/a11y";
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
    default: "Segurança Web MKTCenter",
    template: "%s · Segurança Web MKTCenter",
  },
  description:
    "Segurança Web MKTCenter: acessos, clientes, projetos e pagamentos da MKT Marketing Digital.",
  applicationName: "Segurança Web MKTCenter",
  // Sistema privado: nunca deve ser indexado.
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
  // Aberto pela tela inicial do iPhone, roda em tela cheia como app.
  appleWebApp: { capable: true, title: "Segurança MKT", statusBarStyle: "default" },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Usa a tela inteira (notch / barra de gestos); o layout respeita as safe areas.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F5F6" },
    { media: "(prefers-color-scheme: dark)", color: "#0E0E10" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Nonce gerado por requisição em src/proxy.ts (CSP).
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // Tamanho do texto, alto contraste e menos movimento (escolhidos no botão Acessibilidade).
  const a11y = parseA11y((await cookies()).get(A11Y_COOKIE)?.value);

  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      {...a11yAttributes(a11y)}
      className={`${geistSans.variable} ${geistMono.variable} ${manrope.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <Providers nonce={nonce}>{children}</Providers>
      </body>
    </html>
  );
}
