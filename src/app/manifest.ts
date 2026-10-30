import type { MetadataRoute } from "next";

/** Permite "Adicionar à tela inicial" e abrir como app (sem barra do navegador). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Segurança Web MKTCenter",
    short_name: "Segurança MKT",
    description: "Cofre de acessos e controle de clientes da MKT Marketing Digital.",
    lang: "pt-BR",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F5F5F6",
    theme_color: "#141416",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Rádio Conexão Católica", url: "/projetos/radio" },
      { name: "Site do Roberto", url: "/projetos/roberto" },
      { name: "Pousada", url: "/projetos/pousada" },
    ],
  };
}
