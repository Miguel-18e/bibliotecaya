// Regla de negocio: multa por devolución tardía (desarrollada con TDD).
const MULTA_POR_DIA = 0.5; // soles
const MULTA_MAXIMA = 20; // soles

function calcularMulta(diasRetraso) {
  if (!Number.isInteger(diasRetraso)) throw new TypeError('diasRetraso debe ser un entero');
  if (diasRetraso <= 0) return 0;
  return Math.min(diasRetraso * MULTA_POR_DIA, MULTA_MAXIMA);
}

module.exports = { calcularMulta, MULTA_POR_DIA, MULTA_MAXIMA };
