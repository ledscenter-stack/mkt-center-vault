export const MEDIA_BUCKET = "midia-kit";
export const MEDIA_MAX_BYTES = 50 * 1024 * 1024;

export const MEDIA_CATEGORIES = [
  { id: "logos", label: "Logos" },
  { id: "mascotes", label: "Mascotes" },
  { id: "posts", label: "Posts" },
  { id: "videos", label: "Vídeos" },
  { id: "artes", label: "Artes e banners" },
  { id: "documentos", label: "Documentos (PDF, manual de marca)" },
  { id: "outros", label: "Outros" },
] as const;

export type MediaCategory = (typeof MEDIA_CATEGORIES)[number]["id"];

export type MediaItem = {
  path: string;
  name: string;
  category: MediaCategory;
  size: number;
  mimetype: string;
  createdAt: string | null;
  viewUrl: string | null;
  downloadUrl: string | null;
};

/** Nome de arquivo seguro para o caminho no storage (mantém a extensão). */
export function safeFileName(name: string) {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "arquivo";
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) : "";
  return ext ? `${base}.${ext}` : base;
}

/** Nome exibido: remove o prefixo de data usado para evitar colisões. */
export const displayName = (stored: string) => stored.replace(/^\d{13}-/, "");
