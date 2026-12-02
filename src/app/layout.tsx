import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";
import { ServiceWorker } from "@/components/pwa/service-worker";

export const metadata: Metadata = {
  title: {
    default: "Meu Bolso",
    template: "%s · Meu Bolso",
  },
  description: "Seu bolso sob controle: controle financeiro pessoal.",
  applicationName: "Meu Bolso",
  // Declarar o ícone do iPhone aqui substitui o src/app/icon.svg automático; por isso os dois.
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: "/icons/apple-touch-icon.png",
  },
  // No iPhone, o app instalado abre sem a barra do Safari.
  appleWebApp: { capable: true, title: "Meu Bolso", statusBarStyle: "default" },
};

/** Cor da barra do navegador e do sistema no Android: o azul-marinho do menu. */
export const viewport: Viewport = {
  themeColor: "#0a1424",
};

/**
 * Toda página é renderizada por requisição: o nonce da CSP (src/proxy.ts) só chega aos scripts
 * de páginas dinâmicas.
 */
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await connection();
  return (
    <html
      lang="pt-BR"
      className="h-full antialiased"
    >
      <body className="min-h-full font-sans">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
