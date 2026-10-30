import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

const notices: Record<string, string> = {
  "sem-acesso": "Seu acesso está desativado ou não foi encontrado.",
  "link-invalido": "Link inválido ou expirado. Solicite um novo.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const erro = typeof params.erro === "string" ? params.erro : undefined;

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Entrar</h1>
        <p className="mt-1 text-sm text-muted-foreground">Acesse com sua conta individual.</p>
      </div>
      <LoginForm next={next} notice={erro ? notices[erro] : undefined} />
      <p className="mt-8 text-center text-xs text-muted-foreground">
        A senha de login é diferente da senha do cofre. As senhas dos clientes só abrem com a
        senha do cofre.
      </p>
    </>
  );
}
