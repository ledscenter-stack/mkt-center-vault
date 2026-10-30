import type { MetadataRoute } from "next";

/** Permite "Adicionar à tela inicial" e abrir como app (sem barra do navegador). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "MKT CENTER VAULT",
    short_name: "MKT Vault",
    description: "Cofre privado da MKT Center Marketing Digital.",
    lang: "pt-BR",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F5F7FA",
    theme_color: "#101D32",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Credenciais", url: "/credenciais" },
      { name: "Clientes", url: "/clientes" },
      { name: "Vencimentos", url: "/financeiro/calendario" },
    ],
  };
}
