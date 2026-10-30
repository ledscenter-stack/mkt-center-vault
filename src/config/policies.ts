/**
 * Regras e contatos da MKT Marketing Digital exibidos no app.
 * Para mudar textos, responsáveis ou telefones, altere aqui.
 */
export const PASSWORD_CHANGE_POLICY = {
  title: "Não troque senhas sem avisar o gestor de redes",
  manager: "Edigar",
  text:
    "Em hipótese alguma troque as senhas das redes sociais e dos sites sem comunicar antes o gestor de redes, Edigar.",
};

/** Suporte para quem esqueceu o PIN: WhatsApp direto. */
export const SUPPORT = {
  label: "(11) 97890-9876",
  whatsapp: `https://wa.me/5511978909876?text=${encodeURIComponent(
    "Olá! Esqueci meu PIN do Segurança Web MKTCenter e preciso de ajuda."
  )}`,
};

/** Fotos dos usuários (por nome de usuário). Quem não tem foto aparece com a inicial. */
export const AVATARS: Record<string, string> = {
  edigar: "/avatars/edigar.jpg",
  roberto: "/avatars/roberto.jpg",
  aurelio: "/avatars/aurelio.jpg",
};
