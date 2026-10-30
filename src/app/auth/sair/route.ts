import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Encerra a sessão de quem perdeu o acesso (filiação/perfil inativo) e volta ao login. */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = request.nextUrl.searchParams.get("motivo") === "sem-acesso" ? "?erro=sem-acesso" : "";
  return NextResponse.redirect(url);
}
