/**
 * Preferências de acessibilidade (tamanho do texto, alto contraste, menos movimento).
 * Ficam num cookie para o servidor já desenhar a página certa, sem "piscar".
 * O tema claro/escuro é guardado à parte, pelo next-themes.
 */
export const A11Y_COOKIE = "acessibilidade";

export type TextSize = "normal" | "grande" | "maior";

export type A11yPrefs = {
  texto: TextSize;
  contraste: boolean;
  movimento: boolean;
};

export const DEFAULT_A11Y: A11yPrefs = { texto: "normal", contraste: false, movimento: false };

const TEXT_SIZES: TextSize[] = ["normal", "grande", "maior"];

/** Formato do cookie: "<texto>-<contraste 0|1>-<movimento 0|1>", ex.: "grande-1-0". */
export function parseA11y(raw: string | undefined): A11yPrefs {
  const [texto, contraste, movimento] = (raw ?? "").split("-");
  return {
    texto: TEXT_SIZES.includes(texto as TextSize) ? (texto as TextSize) : "normal",
    contraste: contraste === "1",
    movimento: movimento === "1",
  };
}

export function serializeA11y(p: A11yPrefs) {
  return `${p.texto}-${p.contraste ? 1 : 0}-${p.movimento ? 1 : 0}`;
}

/** Atributos aplicados no <html>; o CSS (globals.css) reage a eles. */
export function a11yAttributes(p: A11yPrefs) {
  return {
    "data-texto": p.texto === "normal" ? undefined : p.texto,
    "data-contraste": p.contraste ? "alto" : undefined,
    "data-movimento": p.movimento ? "reduzido" : undefined,
  };
}
