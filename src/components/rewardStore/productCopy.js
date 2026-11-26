// Textos de vitrine que não podem vir crus da Tray.
// A sincronização sobrescreve description_small com o texto do e-commerce
// (desconto no boleto, parcelamento etc.), que não vale na Loja de Prêmios.

export const PULSEIRA_PRESIDENTE_SEIKO_DESCRIPTION =
  "Pulseira estilo Presidente em aço inoxidável, 20 mm, compatível com o Seiko SKX009.";

function fold(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function isPulseiraPresidenteSeiko(product) {
  const name = fold(product?.name);
  return name.includes("pulseira") && name.includes("presidente") && name.includes("seiko");
}

/** Descrição curta exibida no card e na página do produto. */
export function displayDescription(product) {
  if (isPulseiraPresidenteSeiko(product)) return PULSEIRA_PRESIDENTE_SEIKO_DESCRIPTION;
  const text = product?.description_small;
  return text ? String(text) : "";
}
