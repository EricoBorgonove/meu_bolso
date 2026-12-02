import type { Metadata } from "next";
import { connection } from "next/server";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Meu Bolso",
    template: "%s · Meu Bolso",
  },
  description: "Controle financeiro pessoal.",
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
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
