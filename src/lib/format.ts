const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brlCompact = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});
const integer = new Intl.NumberFormat("pt-BR");
const shortDate = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  timeZone: "America/Sao_Paulo",
});

export const formatCurrency = (cents: number) => brl.format(cents / 100);
export const formatCurrencyCompact = (cents: number) => brlCompact.format(cents / 100);
export const formatInteger = (n: number) => integer.format(n);
/** Datas puras (yyyy-mm-dd) são lidas ao meio-dia para não mudar de dia com o fuso. */
export const formatShortDate = (iso: string) =>
  shortDate.format(new Date(`${iso}T12:00:00-03:00`)).replace(".", "");
