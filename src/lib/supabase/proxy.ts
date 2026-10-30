import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabasePublicEnv } from "@/lib/env";

/** Rotas acessíveis sem sessão. */
const PUBLIC_PREFIXES = [
  "/login",
  "/recuperar",
  "/redefinir-senha",
  "/primeiro-acesso",
  "/convite",
  "/auth/",
  "/manifest.webmanifest",
  "/icon",
  "/apple-icon",
];

const isPublic = (pathname: string) =>
  PUBLIC_PREFIXES.some((prefix) =>
    prefix.endsWith("/")
      ? pathname.startsWith(prefix)
      : pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

/**
 * Renova a sessão do Supabase (getClaims verifica a assinatura do token) e faz o
 * redirecionamento otimista para /login. A autorização real acontece no servidor e no RLS.
 */
export async function updateSession(request: NextRequest, requestHeaders: Headers) {
  const env = supabasePublicEnv();
  let response = NextResponse.next({ request: { headers: requestHeaders } });
  if (!env) return response;

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request: { headers: requestHeaders } });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const { pathname } = request.nextUrl;

  if (!signedIn && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname === "/" || pathname === "/dashboard" ? "" : `?next=${encodeURIComponent(pathname)}`;
    return copySession(response, NextResponse.redirect(url));
  }

  if (signedIn && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return copySession(response, NextResponse.redirect(url));
  }

  return response;
}

/** Leva cookies renovados e cabeçalhos anti-cache para uma resposta diferente. */
function copySession(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => to.cookies.set(cookie));
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = from.headers.get(header);
    if (value) to.headers.set(header, value);
  }
  return to;
}
