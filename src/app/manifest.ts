import type { MetadataRoute } from "next";

/** Manifesto do app instalável (PWA): nome, cores da marca e ícones da tela inicial. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Meu Bolso",
    short_name: "Meu Bolso",
    description: "Seu bolso sob controle: contas, cartões, orçamentos e lançamentos.",
    lang: "pt-BR",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f8faf6",
    theme_color: "#0a1424",
    categories: ["finance"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
