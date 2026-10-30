import "server-only";
import { createClient } from "@/lib/supabase/server";

export type VaultSettings = {
  revealSeconds: number;
  clipboardClearSeconds: number;
};

/** Tempo que a senha fica visível e tempo para limpar a área de transferência. */
export async function getVaultSettings(): Promise<VaultSettings> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("security_settings")
    .select("reveal_seconds, clipboard_clear_seconds")
    .maybeSingle();
  return {
    revealSeconds: data?.reveal_seconds ?? 20,
    clipboardClearSeconds: data?.clipboard_clear_seconds ?? 30,
  };
}
