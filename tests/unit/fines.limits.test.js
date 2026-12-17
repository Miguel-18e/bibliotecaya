// Módulo: multas. Análisis de valores límite y partición de equivalencia.
const { calcularMulta, MULTA_POR_DIA, MULTA_MAXIMA } = require('../../src/fines');

describe('constantes de negocio', () => {
  test('multa por día = S/ 0.50', () => expect(MULTA_POR_DIA).toBe(0.5));
  test('multa máxima = S/ 20', () => expect(MULTA_MAXIMA).toBe(20));
});

describe('partición: sin retraso', () => {
  test.each([[0], [-1], [-30], [-1000]])('%i días => sin multa', d => {
    expect(calcularMulta(d)).toBe(0);
  });
});

describe('partición: retraso proporcional', () => {
  test.each([[3, 1.5], [5, 2.5], [10, 5], [20, 10], [30, 15], [38, 19]])('%i días => S/ %d', (d, esperado) => {
    expect(calcularMulta(d)).toBe(esperado);
  });
});

describe('partición: tope máximo', () => {
  test.each([[40], [41], [60], [365], [100000]])('%i días => tope de S/ 20', d => {
    expect(calcularMulta(d)).toBe(MULTA_MAXIMA);
  });
});

describe('entradas inválidas => TypeError', () => {
  test.each([['5'], [null], [undefined], [NaN], [Infinity], [-Infinity], [true], [{}], [[]], [0.1], [2.5]])(
    'calcularMulta(%p)', valor => { expect(() => calcularMulta(valor)).toThrow(TypeError); });
});

describe('propiedades', () => {
  test('nunca supera el máximo ni es negativa (0..300 días)', () => {
    for (let d = 0; d <= 300; d++) {
      const m = calcularMulta(d);
      expect(m).toBeLessThanOrEqual(MULTA_MAXIMA);
      expect(m).toBeGreaterThanOrEqual(0);
    }
  });
  test('es no decreciente (más días nunca baja la multa)', () => {
    for (let d = 0; d < 100; d++) expect(calcularMulta(d + 1)).toBeGreaterThanOrEqual(calcularMulta(d));
  });
});
