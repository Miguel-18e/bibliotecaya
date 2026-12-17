// TDD: estas pruebas se escribieron ANTES que src/fines.js (ver historial de commits).
const { calcularMulta, MULTA_MAXIMA } = require('../../src/fines');

describe('calcularMulta (valores límite)', () => {
  test.each([
    [-3, 0], [0, 0], [1, 0.5], [2, 1], [39, 19.5], [40, 20], [41, MULTA_MAXIMA], [500, MULTA_MAXIMA],
  ])('%i días de retraso => S/ %d', (dias, esperado) => {
    expect(calcularMulta(dias)).toBe(esperado);
  });

  test('rechaza valores que no son enteros', () => {
    expect(() => calcularMulta('3')).toThrow(TypeError);
    expect(() => calcularMulta(1.5)).toThrow(TypeError);
  });
});
