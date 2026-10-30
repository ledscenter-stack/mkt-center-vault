"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { MEDIA_BUCKET } from "@/lib/media-kit";
import { requireMaster } from "@/server/session";
import { audit } from "@/server/audit";

const pathSchema = z.string().regex(/^[0-9a-f-]{36}\/[a-z]+\/[A-Za-z0-9._-]+$/);

/** Registra envios feitos direto do navegador para o storage (o envio em si passa pelas políticas). */
export async function recordMediaUploads(clientId: string, paths: string[]) {
  const session = await requireMaster();
  const id = z.uuid().parse(clientId);
  const valid = paths.filter((p) => pathSchema.safeParse(p).success && p.startsWith(`${id}/`)).slice(0, 50);
  if (valid.length) {
    await audit({
      action: "media.uploaded",
      actorId: session.userId,
      organizationId: session.organizationId,
      entityType: "client",
      entityId: id,
      metadata: { files: valid.length, first: valid[0] },
    });
  }
  revalidatePath("/projetos", "layout");
}

export async function deleteMediaFile(path: string) {
  const session = await requireMaster();
  const parsed = pathSchema.parse(path);
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(MEDIA_BUCKET).remove([parsed]);
  if (error || !data?.length) return { ok: false, message: "Não foi possível apagar o arquivo." };
  const clientId = parsed.slice(0, 36);
  await audit({
    action: "media.deleted",
    actorId: session.userId,
    organizationId: session.organizationId,
    entityType: "client",
    entityId: clientId,
    metadata: { file: parsed },
  });
  revalidatePath("/projetos", "layout");
  return { ok: true };
}
