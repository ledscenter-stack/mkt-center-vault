import "server-only";
import { createClient } from "@/lib/supabase/server";
import { MEDIA_BUCKET, MEDIA_CATEGORIES, displayName, type MediaItem } from "@/lib/media-kit";

const URL_TTL_SECONDS = 60 * 60;

/**
 * Arquivos do mídia kit de um cliente, com links temporários (1 h).
 * Usa a sessão do usuário: as políticas do storage decidem o que aparece.
 */
export async function listMediaKit(clientId: string): Promise<MediaItem[]> {
  const supabase = await createClient();
  const bucket = supabase.storage.from(MEDIA_BUCKET);

  const lists = await Promise.all(
    MEDIA_CATEGORIES.map(async (cat) => {
      const { data } = await bucket.list(`${clientId}/${cat.id}`, {
        limit: 200,
        sortBy: { column: "created_at", order: "desc" },
      });
      return (data ?? [])
        .filter((f) => f.id && f.name !== ".emptyFolderPlaceholder")
        .map((f) => ({
          path: `${clientId}/${cat.id}/${f.name}`,
          name: displayName(f.name),
          category: cat.id,
          size: Number(f.metadata?.size ?? 0),
          mimetype: String(f.metadata?.mimetype ?? ""),
          createdAt: f.created_at ?? null,
        }));
    })
  );
  const files = lists.flat();
  if (files.length === 0) return [];

  const paths = files.map((f) => f.path);
  const [{ data: views }, { data: downloads }] = await Promise.all([
    bucket.createSignedUrls(paths, URL_TTL_SECONDS),
    bucket.createSignedUrls(paths, URL_TTL_SECONDS, { download: true }),
  ]);
  const viewBy = new Map((views ?? []).map((v) => [v.path, v.signedUrl]));
  const downloadBy = new Map((downloads ?? []).map((v) => [v.path, v.signedUrl]));

  return files.map((f) => ({
    ...f,
    viewUrl: viewBy.get(f.path) ?? null,
    downloadUrl: downloadBy.get(f.path) ?? null,
  }));
}

/** Primeira logo do mídia kit (para os cartões do dashboard). */
export async function firstLogoUrl(clientId: string) {
  const supabase = await createClient();
  const bucket = supabase.storage.from(MEDIA_BUCKET);
  const { data } = await bucket.list(`${clientId}/logos`, { limit: 1, sortBy: { column: "created_at", order: "asc" } });
  const file = data?.find((f) => f.id);
  if (!file) return null;
  const { data: signed } = await bucket.createSignedUrl(`${clientId}/logos/${file.name}`, URL_TTL_SECONDS);
  return signed?.signedUrl ?? null;
}
