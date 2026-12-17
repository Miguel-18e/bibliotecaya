// Módulo: servicio de préstamos, con repositorios reales y un reloj controlado.
const { LoanService } = require('../../src/loanService');
const { BookRepository, MemberRepository, LoanRepository } = require('../../src/repositories');

const DIA = 24 * 60 * 60 * 1000;

function sistema({ libros, socios } = {}) {
  let ahora = new Date('2026-06-01T10:00:00Z');
  const books = new BookRepository(libros || [
    { id: 1, titulo: 'A', copiasDisponibles: 1 },
    { id: 2, titulo: 'B', copiasDisponibles: 1 },
    { id: 3, titulo: 'C', copiasDisponibles: 1 },
    { id: 4, titulo: 'D', copiasDisponibles: 1 },
  ]);
  const members = new MemberRepository(socios || [
    { id: 1, nombre: 'Ana', email: 'ana@u.edu', multaPendiente: 0 },
    { id: 2, nombre: 'Luis', email: 'luis@u.edu', multaPendiente: 0 },
  ]);
  const loans = new LoanRepository();
  const notifier = { enviar: jest.fn().mockResolvedValue(true) };
  const service = new LoanService({ books, members, loans, notifier, clock: () => ahora });
  return {
    service, books, members, loans, notifier,
    avanzarDias: d => { ahora = new Date(ahora.getTime() + d * DIA); },
    avanzarMs: ms => { ahora = new Date(ahora.getTime() + ms); },
    inicio: new Date(ahora),
  };
}

describe('prestar', () => {
  test('guarda fechas y valores iniciales del préstamo', async () => {
    const s = sistema();
    const l = await s.service.prestar(1, 1);
    expect(l.prestadoEn).toEqual(s.inicio);
    expect(l.venceEn).toEqual(new Date(s.inicio.getTime() + 7 * DIA));
    expect(l.devueltoEn).toBeNull();
    expect(l.multa).toBe(0);
  });
  test('asigna ids consecutivos', async () => {
    const s = sistema();
    expect((await s.service.prestar(1, 1)).id).toBe(1);
    expect((await s.service.prestar(1, 2)).id).toBe(2);
  });
  test('descuenta una copia del libro', async () => {
    const s = sistema({ libros: [{ id: 1, titulo: 'A', copiasDisponibles: 3 }] });
    await s.service.prestar(1, 1);
    expect(s.books.findById(1).copiasDisponibles).toBe(2);
  });
  test('la última copia solo se presta una vez', async () => {
    const s = sistema();
    await s.service.prestar(1, 1);
    await expect(s.service.prestar(2, 1)).rejects.toThrow('SIN_COPIAS');
  });
  test('las copias nunca quedan en negativo', async () => {
    const s = sistema();
    await s.service.prestar(1, 1);
    await s.service.prestar(2, 1).catch(() => {});
    expect(s.books.findById(1).copiasDisponibles).toBe(0);
  });
  test('permite exactamente 3 préstamos activos', async () => {
    const s = sistema();
    for (const libro of [1, 2, 3]) await s.service.prestar(1, libro);
    expect(s.loans.activeByMember(1)).toHaveLength(3);
  });
  test('el cuarto préstamo se rechaza', async () => {
    const s = sistema();
    for (const libro of [1, 2, 3]) await s.service.prestar(1, libro);
    await expect(s.service.prestar(1, 4)).rejects.toThrow('LIMITE_PRESTAMOS');
  });
  test('el límite es por socio, no global', async () => {
    const s = sistema();
    for (const libro of [1, 2, 3]) await s.service.prestar(1, libro);
    await expect(s.service.prestar(2, 4)).resolves.toBeDefined();
  });
  test('devolver un libro libera cupo', async () => {
    const s = sistema();
    for (const libro of [1, 2, 3]) await s.service.prestar(1, libro);
    await s.service.devolver(1);
    await expect(s.service.prestar(1, 4)).resolves.toBeDefined();
  });
  test('socio inexistente tiene prioridad sobre libro inexistente', async () => {
    await expect(sistema().service.prestar(99, 99)).rejects.toThrow('SOCIO_NO_EXISTE');
  });
  test('socio con multa se rechaza aunque el libro no tenga copias', async () => {
    const s = sistema({
      libros: [{ id: 1, titulo: 'A', copiasDisponibles: 0 }],
      socios: [{ id: 1, email: 'a@u.edu', multaPendiente: 1 }],
    });
    await expect(s.service.prestar(1, 1)).rejects.toThrow('SOCIO_CON_MULTA');
  });
  test('un préstamo rechazado no crea registros', async () => {
    const s = sistema();
    await s.service.prestar(2, 99).catch(() => {});
    expect(s.loans.activeByMember(2)).toHaveLength(0);
  });
});

describe('devolver: cálculo de multas con reloj controlado', () => {
  test('devolución anticipada => sin multa', async () => {
    const s = sistema(); const l = await s.service.prestar(1, 1);
    s.avanzarDias(1);
    expect((await s.service.devolver(l.id)).multa).toBe(0);
  });
  test('devolución exacta en el vencimiento => sin multa', async () => {
    const s = sistema(); const l = await s.service.prestar(1, 1);
    s.avanzarDias(7);
    expect((await s.service.devolver(l.id)).multa).toBe(0);
  });
  test('1 milisegundo tarde => cuenta como 1 día (S/ 0.50)', async () => {
    const s = sistema(); const l = await s.service.prestar(1, 1);
    s.avanzarMs(7 * DIA + 1);
    expect((await s.service.devolver(l.id)).multa).toBe(0.5);
  });
  test.each([[1, 0.5], [2, 1], [10, 5], [39, 19.5], [40, 20], [41, 20], [100, 20]])(
    '%i día(s) de retraso => S/ %d', async (retraso, esperado) => {
      const s = sistema(); const l = await s.service.prestar(1, 1);
      s.avanzarDias(7 + retraso);
      expect((await s.service.devolver(l.id)).multa).toBe(esperado);
    });
  test('la devolución restaura la copia', async () => {
    const s = sistema(); const l = await s.service.prestar(1, 1);
    await s.service.devolver(l.id);
    expect(s.books.findById(1).copiasDisponibles).toBe(1);
  });
  test('registra la fecha de devolución', async () => {
    const s = sistema(); const l = await s.service.prestar(1, 1);
    s.avanzarDias(2);
    expect((await s.service.devolver(l.id)).devueltoEn).toEqual(new Date(s.inicio.getTime() + 2 * DIA));
  });
  test('devolver dos veces falla y no suma copias de más', async () => {
    const s = sistema(); const l = await s.service.prestar(1, 1);
    await s.service.devolver(l.id);
    await expect(s.service.devolver(l.id)).rejects.toThrow('YA_DEVUELTO');
    expect(s.books.findById(1).copiasDisponibles).toBe(1);
  });
  test('devolver un préstamo inexistente falla', async () => {
    await expect(sistema().service.devolver(42)).rejects.toThrow('PRESTAMO_NO_EXISTE');
  });
});

describe('devolver: multas y notificaciones', () => {
  test('la multa se guarda en el socio', async () => {
    const s = sistema(); const l = await s.service.prestar(1, 1);
    s.avanzarDias(9);
    await s.service.devolver(l.id);
    expect(s.members.findById(1).multaPendiente).toBe(1);
  });
  test('las multas de varios préstamos se acumulan', async () => {
    const s = sistema();
    const a = await s.service.prestar(1, 1);
    const b = await s.service.prestar(1, 2);
    s.avanzarDias(9);
    await s.service.devolver(a.id);
    await s.service.devolver(b.id);
    expect(s.members.findById(1).multaPendiente).toBe(2);
  });
  test('con multa pendiente ya no puede pedir prestado', async () => {
    const s = sistema(); const l = await s.service.prestar(1, 1);
    s.avanzarDias(8);
    await s.service.devolver(l.id);
    await expect(s.service.prestar(1, 2)).rejects.toThrow('SOCIO_CON_MULTA');
  });
  test('una multa no afecta a otros socios', async () => {
    const s = sistema(); const l = await s.service.prestar(1, 1);
    s.avanzarDias(8);
    await s.service.devolver(l.id);
    await expect(s.service.prestar(2, 2)).resolves.toBeDefined();
  });
  test('sin multa, el socio puede volver a pedir el mismo libro', async () => {
    const s = sistema(); const l = await s.service.prestar(1, 1);
    await s.service.devolver(l.id);
    await expect(s.service.prestar(1, 1)).resolves.toBeDefined();
  });
  test('con multa se envía exactamente un correo con el monto', async () => {
    const s = sistema(); const l = await s.service.prestar(1, 1);
    s.avanzarDias(11);
    await s.service.devolver(l.id);
    expect(s.notifier.enviar).toHaveBeenCalledTimes(1);
    expect(s.notifier.enviar).toHaveBeenCalledWith('ana@u.edu', expect.stringContaining('S/ 2.00'));
  });
  test('sin multa no se envía correo', async () => {
    const s = sistema(); const l = await s.service.prestar(1, 1);
    await s.service.devolver(l.id);
    expect(s.notifier.enviar).not.toHaveBeenCalled();
  });
});
