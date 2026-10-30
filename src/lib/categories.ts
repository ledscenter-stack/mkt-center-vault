export type CategoryGroup = "social" | "site" | "hosting" | "domain" | "development" | "other";

export const GROUP_LABEL: Record<CategoryGroup, string> = {
  social: "Redes sociais",
  site: "Sites",
  hosting: "Hospedagens",
  domain: "Domínios",
  development: "Desenvolvimento",
  other: "Outros",
};

export const GROUP_ORDER: CategoryGroup[] = ["social", "site", "hosting", "domain", "development", "other"];
